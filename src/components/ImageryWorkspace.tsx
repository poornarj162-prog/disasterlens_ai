import React, { useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  Film,
  Loader2,
  Sparkles,
  Upload,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Image as ImageIcon,
} from 'lucide-react';
import {
  DemoScenario,
  DetectedObject,
  DisasterAssessment,
  ImageMetadataInfo,
  VideoSampledFrame,
} from '../types/assessment';
import { formatFileSize } from '../utils/exif';

interface ImageryWorkspaceProps {
  imageUrl: string;
  metadata: ImageMetadataInfo;
  assessment: DisasterAssessment | null;
  visibleDetections?: DetectedObject[];
  showOverlays?: boolean;
  onToggleOverlays?: () => void;
  demoScenarios: DemoScenario[];
  activeDemoId: string | null;
  isAnalyzing: boolean;
  analysisProgressLabel?: string | null;
  analysisError: string | null;
  canRetry?: boolean;
  onRetryAnalysis?: () => void;
  fromCache?: boolean;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  onSelectDemo: (scenario: DemoScenario) => void;
  onUploadFile: (file: File) => void;
  onUploadVideo: (file: File, intervalSeconds: number) => void;
  videoFrames: VideoSampledFrame[];
  activeVideoFrameId: string | null;
  onSelectVideoFrame: (frameId: string) => void;
  onRunLiveAnalysis: () => void;
  onGoToReport?: () => void;
}

function getBoxStrokeColor(category: DetectedObject['category'], isSelected: boolean): string {
  if (isSelected) return '#0F766E';
  switch (category) {
    case 'Person':
      return '#DC2626';
    case 'Vehicle':
      return '#D97706';
    case 'Building':
      return '#38BDF8';
    case 'Flood Region':
      return '#0EA5E9';
    case 'Debris / Hazard':
      return '#F59E0B';
    default:
      return '#2DD4BF';
  }
}

export const ImageryWorkspace: React.FC<ImageryWorkspaceProps> = ({
  imageUrl,
  metadata,
  assessment,
  visibleDetections,
  showOverlays: controlledShowOverlays,
  onToggleOverlays,
  demoScenarios,
  activeDemoId,
  isAnalyzing,
  analysisProgressLabel,
  analysisError,
  canRetry = false,
  onRetryAnalysis,
  fromCache = false,
  selectedObjectId,
  onSelectObject,
  onSelectDemo,
  onUploadFile,
  onUploadVideo,
  videoFrames,
  activeVideoFrameId,
  onSelectVideoFrame,
  onRunLiveAnalysis,
  onGoToReport,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [internalShowOverlays, setInternalShowOverlays] = useState(true);
  const [zoom, setZoom] = useState(1);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [videoIntervalSec, setVideoIntervalSec] = useState<number>(3);

  const showOverlays =
    controlledShowOverlays !== undefined ? controlledShowOverlays : internalShowOverlays;
  const handleToggleOverlays = () => {
    if (onToggleOverlays) {
      onToggleOverlays();
    } else {
      setInternalShowOverlays((prev) => !prev);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageLoadError(false);
      onUploadFile(file);
      e.target.value = '';
    }
  };

  const handleVideoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setImageLoadError(false);
      onUploadVideo(file, videoIntervalSec);
      e.target.value = '';
    }
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (isAnalyzing) return;
    const file = e.dataTransfer.files?.[0];
    if (!file) return;
    setImageLoadError(false);
    if (
      file.type === 'video/mp4' ||
      file.type === 'video/webm' ||
      file.name.toLowerCase().endsWith('.mp4') ||
      file.name.toLowerCase().endsWith('.webm')
    ) {
      onUploadVideo(file, videoIntervalSec);
    } else {
      onUploadFile(file);
    }
  };

  const boxSource = visibleDetections ?? assessment?.detectedObjects ?? [];
  const overlayObjects = boxSource.filter(
    (obj) => Array.isArray(obj.box2d) && obj.box2d.length === 4
  );

  return (
    <section
      id="imagery"
      aria-label="Disaster imagery, video sampling, and AI vision workspace"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
    >
      {/* Workspace Toolbar */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4 bg-[#F6F8FB]">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-semibold text-[#0B1F3A] mr-1">
            Demonstration Scenarios:
          </span>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/80 rounded-lg">
            {demoScenarios.map((scenario) => {
              const isActive = activeDemoId === scenario.id && videoFrames.length === 0;
              return (
                <button
                  key={scenario.id}
                  type="button"
                  onClick={() => {
                    setImageLoadError(false);
                    setZoom(1);
                    onSelectDemo(scenario);
                  }}
                  className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-colors duration-150 whitespace-nowrap shrink-0 ${
                    isActive
                      ? 'bg-[#0B1F3A] text-white'
                      : 'text-slate-800 hover:text-[#0B1F3A] hover:bg-white'
                  }`}
                >
                  {scenario.shortLabel}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload disaster photograph"
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-50 transition-colors duration-150 whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            Upload Image
          </button>

          <div className="inline-flex items-center gap-1.5 border border-slate-300 rounded-lg bg-white px-2.5 py-1">
            <label htmlFor="video-interval-select" className="text-sm font-medium text-[#0B1F3A] whitespace-nowrap">
              Sample:
            </label>
            <select
              id="video-interval-select"
              value={videoIntervalSec}
              onChange={(e) => setVideoIntervalSec(Number(e.target.value))}
              disabled={isAnalyzing}
              className="text-sm font-semibold text-[#0B1F3A] bg-transparent"
            >
              <option value={1}>1s</option>
              <option value={2}>2s</option>
              <option value={3}>3s</option>
              <option value={5}>5s</option>
              <option value={10}>10s</option>
            </select>
            <input
              ref={videoInputRef}
              type="file"
              accept="video/mp4,video/webm"
              onChange={handleVideoChange}
              className="hidden"
              aria-label="Upload short disaster video"
            />
            <button
              type="button"
              onClick={() => videoInputRef.current?.click()}
              disabled={isAnalyzing}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-sm font-semibold rounded-md bg-slate-100 text-[#0B1F3A] hover:bg-slate-200 disabled:opacity-50 transition-colors whitespace-nowrap shrink-0"
            >
              <Film className="w-4 h-4" aria-hidden="true" />
              Upload Video
            </button>
          </div>

          <button
            type="button"
            onClick={onRunLiveAnalysis}
            disabled={isAnalyzing || !imageUrl}
            aria-busy={isAnalyzing}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-150 whitespace-nowrap shrink-0 shadow-xs"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Sparkles className="w-4 h-4" aria-hidden="true" />
            )}
            {isAnalyzing ? (analysisProgressLabel || 'Analysing image…') : 'Run Gemini Vision'}
          </button>

          {onGoToReport && assessment && !isAnalyzing && (
            <button
              type="button"
              onClick={onGoToReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-[#0F766E] bg-white text-[#0F766E] hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0"
            >
              Go to Report
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Viewport + Drag-and-Drop / Image Controls */}
      <div className="p-5 space-y-4">
        {analysisError && (
          <div
            role="alert"
            className="px-4 py-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900 flex flex-wrap items-center justify-between gap-3"
          >
            <span>
              <strong className="font-semibold">Analysis Error: </strong>
              {analysisError}
            </span>
            {canRetry && onRetryAnalysis && (
              <button
                type="button"
                onClick={onRetryAnalysis}
                disabled={isAnalyzing}
                className="px-3 py-1.5 text-sm font-semibold rounded-md bg-white border border-red-300 text-red-900 hover:bg-red-100 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}

        {fromCache && assessment && !isAnalyzing && (
          <div
            role="status"
            className="px-4 py-2.5 rounded-lg bg-[#F6F8FB] border border-slate-200 text-sm text-slate-800"
          >
            <strong className="font-semibold text-[#0F766E]">Session cache hit: </strong>
            Loaded previous analysis for this exact file without calling the Gemini API again.
          </div>
        )}

        {videoFrames.length > 0 && (
          <div className="px-4 py-2.5 rounded-lg bg-amber-50 border border-amber-300 text-sm text-amber-950 flex flex-wrap items-center justify-between gap-2">
            <span>
              <strong className="font-semibold text-[#92400E]">
                Analysed as sampled frames, not continuous video tracking.
              </strong>{' '}
              Showing {videoFrames.length} frames sampled every {videoIntervalSec}s (max 10 frames).
            </span>
            <span className="tabular-nums font-medium text-[#92400E]">
              Source: {metadata.fileName}
            </span>
          </div>
        )}

        <div
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={handleDrop}
          className={`relative rounded-xl border overflow-hidden bg-[#0B1F3A] transition-colors ${
            isDragging ? 'border-[#0F766E] ring-2 ring-[#0F766E]' : 'border-slate-200'
          }`}
        >
          {/* Image Canvas + Bounding Box Overlay */}
          <div className="relative w-full aspect-[16/9] max-h-[480px] overflow-auto flex items-center justify-center bg-[#08172B]">
            {imageUrl && !imageLoadError ? (
              <div
                className="relative inline-block transition-transform duration-150 ease-out origin-center"
                style={{ transform: `scale(${zoom})` }}
              >
                <img
                  src={imageUrl}
                  alt={`Disaster aerial survey: ${metadata.fileName}`}
                  referrerPolicy="no-referrer"
                  onError={() => setImageLoadError(true)}
                  className="block max-w-full max-h-[480px] w-auto h-auto object-contain select-none"
                />

                {showOverlays && overlayObjects.length > 0 && (
                  <svg
                    viewBox="0 0 1000 1000"
                    preserveAspectRatio="none"
                    className="absolute inset-0 w-full h-full pointer-events-none"
                    aria-label="AI detected object bounding overlays"
                  >
                    {overlayObjects.map((obj) => {
                      const [ymin, xmin, ymax, xmax] = obj.box2d!;
                      const isSelected = selectedObjectId === obj.id;
                      const stroke = getBoxStrokeColor(obj.category, isSelected);
                      const width = Math.max(8, xmax - xmin);
                      const height = Math.max(8, ymax - ymin);
                      const labelY = ymin > 32 ? ymin - 8 : Math.min(985, ymax + 18);

                      return (
                        <g
                          key={obj.id}
                          className="pointer-events-auto cursor-pointer"
                          onClick={() =>
                            onSelectObject(isSelected ? null : obj.id)
                          }
                        >
                          <rect
                            x={xmin}
                            y={ymin}
                            width={width}
                            height={height}
                            fill={isSelected ? 'rgba(15, 118, 110, 0.20)' : 'rgba(11, 31, 58, 0.08)'}
                            stroke={stroke}
                            strokeWidth={isSelected ? 4 : 2.5}
                            strokeDasharray={obj.category === 'Flood Region' ? '8 4' : undefined}
                          />
                          <rect
                            x={xmin}
                            y={Math.max(0, labelY - 20)}
                            width={Math.min(340, Math.max(120, obj.label.length * 8.5 + 48))}
                            height={22}
                            fill="#0B1F3A"
                            fillOpacity={0.9}
                            rx={4}
                          />
                          <text
                            x={xmin + 6}
                            y={Math.max(15, labelY - 5)}
                            fill="#FFFFFF"
                            fontSize="13"
                            fontFamily="Plus Jakarta Sans, sans-serif"
                            fontWeight="600"
                          >
                            {obj.label} ({obj.confidence}%)
                          </text>
                        </g>
                      );
                    })}
                  </svg>
                )}
              </div>
            ) : (
              <div className="flex flex-col items-center justify-center p-10 text-center text-slate-100">
                <ImageIcon className="w-10 h-10 text-slate-200 mb-3" aria-hidden="true" />
                <p className="text-sm font-medium text-white">
                  Drop a flood/disaster photograph (JPEG, PNG, WebP) or short video (MP4/WebM, max 30 MB)
                </p>
                <p className="text-sm text-slate-200 mt-1">
                  Extracts EXIF GNSS position (GPS / NavIC / other) &amp; camera parameters when present · Samples video frames in-browser
                </p>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="mt-4 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors"
                >
                  Select Image File
                </button>
              </div>
            )}

            {isAnalyzing && (
              <div
                role="status"
                aria-live="polite"
                className="absolute inset-0 bg-[#0B1F3A]/85 backdrop-blur-[2px] flex flex-col items-center justify-center text-white p-6 text-center"
              >
                <Loader2 className="w-8 h-8 animate-spin text-teal-300 mb-3" aria-hidden="true" />
                <p className="text-sm font-semibold">
                  {analysisProgressLabel || 'Analysing image…'}
                </p>
                <p className="text-sm text-slate-100 mt-1 max-w-md">
                  Detecting visible people, vehicles, buildings, flood regions, and generating explainable emergency actions.
                </p>
              </div>
            )}

            {isDragging && (
              <div className="absolute inset-0 bg-[#0B1F3A]/85 flex items-center justify-center text-white border-2 border-dashed border-[#0F766E]">
                <p className="text-sm font-semibold">Drop image or MP4/WebM video to inspect</p>
              </div>
            )}
          </div>

          {/* Bottom Image Inspection Bar */}
          <div className="px-4 py-2.5 bg-[#0F294D] border-t border-white/10 text-sm text-slate-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2 tabular-nums">
              <span className="text-white font-semibold truncate max-w-[220px]">
                {metadata.fileName}
              </span>
              {metadata.width && metadata.height && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    {metadata.width}×{metadata.height}px
                    {metadata.compressedWidth &&
                      metadata.compressedHeight &&
                      (metadata.compressedWidth !== metadata.width ||
                        metadata.compressedHeight !== metadata.height) &&
                      ` → ${metadata.compressedWidth}×${metadata.compressedHeight}px`}
                  </span>
                </>
              )}
              {typeof metadata.fileSizeBytes === 'number' && metadata.fileSizeBytes > 0 && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>
                    Original: {formatFileSize(metadata.fileSizeBytes)}
                    {typeof metadata.compressedSizeBytes === 'number' &&
                      metadata.compressedSizeBytes > 0 &&
                      ` → Compressed: ${formatFileSize(metadata.compressedSizeBytes)}`}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span>
                {metadata.hasExifGps
                  ? 'EXIF GNSS position (GPS / NavIC / other) Present'
                  : 'No EXIF GNSS position (GPS / NavIC / other)'}
              </span>
              {assessment && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="text-teal-200 font-medium">
                    {assessment.analysisSource === 'gemini-vision'
                      ? 'Live Gemini Vision'
                      : 'Demo Baseline (Click Run Gemini Vision for Live Analysis)'}
                  </span>
                </>
              )}
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleToggleOverlays}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-sm font-medium text-slate-100 hover:bg-white/10 transition-colors whitespace-nowrap shrink-0"
              >
                {showOverlays ? (
                  <Eye className="w-4 h-4 text-teal-300" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-4 h-4" aria-hidden="true" />
                )}
                {showOverlays ? 'Hide Boxes' : 'Show Boxes'}
              </button>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.max(1, Number((z - 0.25).toFixed(2))))}
                aria-label="Zoom out image"
                className="p-1.5 rounded text-slate-100 hover:bg-white/10 transition-colors"
              >
                <ZoomOut className="w-4 h-4" />
              </button>
              <span className="tabular-nums text-sm w-12 text-center">
                {Math.round(zoom * 100)}%
              </span>
              <button
                type="button"
                onClick={() => setZoom((z) => Math.min(2.5, Number((z + 0.25).toFixed(2))))}
                aria-label="Zoom in image"
                className="p-1.5 rounded text-slate-100 hover:bg-white/10 transition-colors"
              >
                <ZoomIn className="w-4 h-4" />
              </button>
              {zoom !== 1 && (
                <button
                  type="button"
                  onClick={() => setZoom(1)}
                  aria-label="Reset zoom"
                  className="p-1.5 rounded text-slate-100 hover:bg-white/10 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Annotated Sampled Video Frame Gallery */}
        {videoFrames.length > 0 && (
          <div className="pt-2 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
              <h3 className="font-semibold text-[#0B1F3A]">
                Annotated Sampled Video Frames ({videoFrames.length})
              </h3>
              <span className="text-slate-700">
                Click any frame to inspect its detections and overlays
              </span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-3">
              {videoFrames.map((frame) => {
                const isSelected = frame.id === activeVideoFrameId;
                const detCount =
                  frame.assessment?.detectedObjects.reduce((s, d) => s + d.count, 0) ?? 0;

                return (
                  <button
                    key={frame.id}
                    type="button"
                    onClick={() => onSelectVideoFrame(frame.id)}
                    className={`text-left rounded-lg border overflow-hidden transition-colors ${
                      isSelected
                        ? 'border-[#0F766E] ring-2 ring-[#0F766E]/40 bg-teal-50/40'
                        : 'border-slate-200 hover:border-slate-300 bg-white'
                    }`}
                  >
                    <div className="relative">
                      <img
                        src={frame.dataUrl}
                        alt={`Video frame at ${frame.timestampLabel}`}
                        className="w-full h-24 object-cover"
                      />
                      <span className="absolute bottom-1 left-1 px-1.5 py-0.5 rounded bg-[#0B1F3A]/95 text-white tabular-nums text-xs font-medium">
                        {frame.timestampLabel}
                      </span>
                    </div>
                    <div className="p-2 text-sm space-y-0.5">
                      <div className="font-semibold text-[#0B1F3A] truncate">
                        {frame.assessment
                          ? `${frame.assessment.overallSeverity} · ${detCount} obj`
                          : frame.error
                            ? 'Analysis failed'
                            : 'Queued...'}
                      </div>
                      <div className="text-slate-700 truncate text-sm">
                        {frame.assessment?.disasterType ?? `Frame #${frame.frameIndex}`}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Concise Visual Narrative */}
        {assessment && (
          <div className="pt-3 border-t border-slate-200">
            <h3 className="text-sm font-semibold text-[#0B1F3A]">
              Visual Scene Summary
            </h3>
            <p className="mt-1 text-sm text-slate-700 leading-relaxed max-w-4xl">
              {assessment.imageObservations}
            </p>
          </div>
        )}
      </div>
    </section>
  );
};
