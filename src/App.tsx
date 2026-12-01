/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRight, CheckCircle2 } from 'lucide-react';
import { TopBar } from './components/TopBar';
import { Sidebar } from './components/Sidebar';
import { OverviewStrip } from './components/OverviewStrip';
import { ImageryWorkspace } from './components/ImageryWorkspace';
import { AgenticPipelineView } from './components/AgenticPipelineView';
import { GeoLocationMap } from './components/GeoLocationMap';
import { DamageAndDetections } from './components/DamageAndDetections';
import { DroneGeorefAndAccuracyPanel } from './components/DroneGeorefAndAccuracyPanel';
import { FacilityContextPanel } from './components/FacilityContextPanel';
import { BeforeAfterComparison } from './components/BeforeAfterComparison';
import { IsroIntelligenceHub } from './components/IsroIntelligenceHub';
import { ResponseRecommendations } from './components/ResponseRecommendations';
import { ChennaiView } from './components/ChennaiView';
import { EmergencyHelplinesView } from './components/EmergencyHelplinesView';
import { ReportModal } from './components/ReportModal';
import { AboutView } from './components/AboutView';
import { DEMO_SCENARIOS } from './data/demoScenarios';
import {
  AccuracyCheckEntry,
  AppTab,
  BeforeAfterComparisonResult,
  ComparisonImageSlot,
  DemoScenario,
  DetectedObject,
  DetectionReviewStatus,
  DisasterAssessment,
  DroneMetadata,
  FacilityRecord,
  GeoLocationData,
  HumanReviewStatus,
  ImageMetadataInfo,
  VideoSampledFrame,
} from './types/assessment';
import { computeContentHash, sessionAnalysisCache } from './utils/analysisCache';
import { DetectionClassFilter, filterDetections } from './utils/detectionFilter';
import { extractImageAndExif, urlToBase64 } from './utils/exif';
import { hasRealDetectionLocation } from './utils/detectionExport';
import { findNearestFacilities } from './utils/facilityParser';
import {
  computeMeanErrorMeters,
  enrichDetectionWithGeoref,
  haversineDistanceMeters,
} from './utils/georeference';
import { sampleVideoFrames } from './utils/videoSampler';

const INITIAL_SCENARIO = DEMO_SCENARIOS[0];

const EMPTY_METADATA: ImageMetadataInfo = {
  fileName: 'No file loaded',
  mimeType: '',
  hasExifGps: false,
};

function createEmptyDroneMetadata(
  meta?: ImageMetadataInfo,
  gps?: GeoLocationData | null,
  keepSource?: DroneMetadata['positioningSource']
): DroneMetadata {
  const isVerifiedExif = gps?.source === 'exif-gps';
  return {
    latitude: isVerifiedExif && gps ? String(gps.latitude) : '',
    longitude: isVerifiedExif && gps ? String(gps.longitude) : '',
    altitudeMeters:
      typeof meta?.altitudeMeters === 'number' ? String(meta.altitudeMeters) : '',
    headingDegrees:
      typeof meta?.headingDegrees === 'number' ? String(meta.headingDegrees) : '',
    focalLengthMm:
      typeof meta?.focalLengthMm === 'number' ? String(meta.focalLengthMm) : '',
    sensorWidthMm: '',
    imageWidthPx: typeof meta?.width === 'number' ? String(meta.width) : '',
    imageHeightPx: typeof meta?.height === 'number' ? String(meta.height) : '',
    positioningSource: keepSource ?? 'Unknown',
  };
}

function toFriendlyAnalysisError(err: unknown): {
  message: string;
  retryable: boolean;
} {
  if (err instanceof Error) {
    if (err.name === 'TimeoutError') {
      return {
        message: 'Analysis timed out after 90 seconds. Please click Retry or try a smaller image.',
        retryable: true,
      };
    }
    const raw = err.message || '';
    const lower = raw.toLowerCase();
    if (
      lower.includes('unsupported image format') ||
      lower.includes('not a valid readable image') ||
      lower.includes('empty') ||
      lower.includes('exceeds the 15 mb') ||
      lower.includes('exceeds 30 mb') ||
      lower.includes('unsupported video format')
    ) {
      return { message: raw, retryable: false };
    }
    if (lower.includes('too many analysis requests') || lower.includes('rate limit') || lower.includes('429')) {
      return {
        message: raw || 'Too many requests right now. Please wait a minute and click Retry.',
        retryable: true,
      };
    }
    if (lower.includes('failed to fetch') || lower.includes('networkerror')) {
      return {
        message: 'Could not reach the analysis server. Check your connection and click Retry.',
        retryable: true,
      };
    }
    // Strip accidental stack lines if ever present
    const firstLine = raw.split('\n')[0]?.trim();
    if (firstLine && !firstLine.includes('AIza')) {
      return { message: firstLine, retryable: true };
    }
  }
  return {
    message: 'Unable to complete analysis right now. Please click Retry.',
    retryable: true,
  };
}

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('overview');
  const [activeDemoId, setActiveDemoId] = useState<string | null>(INITIAL_SCENARIO.id);
  const [imageUrl, setImageUrl] = useState<string>(INITIAL_SCENARIO.imageUrl);
  const [uploadedBase64, setUploadedBase64] = useState<string | null>(null);
  const [metadata, setMetadata] = useState<ImageMetadataInfo>(INITIAL_SCENARIO.metadata);
  const [geoLocation, setGeoLocation] = useState<GeoLocationData | null>(
    INITIAL_SCENARIO.geoLocation
  );
  const [assessment, setAssessment] = useState<DisasterAssessment | null>(
    INITIAL_SCENARIO.baselineAssessment
  );
  const [isAnalyzing, setIsAnalyzing] = useState<boolean>(false);
  const [analysisProgressLabel, setAnalysisProgressLabel] = useState<string | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [canRetry, setCanRetry] = useState<boolean>(false);
  const [fromCache, setFromCache] = useState<boolean>(false);
  const [analysisCompletedFlag, setAnalysisCompletedFlag] = useState<boolean>(false);
  const [selectedObjectId, setSelectedObjectId] = useState<string | null>(null);
  const [showNewMissionConfirm, setShowNewMissionConfirm] = useState<boolean>(false);

  // Filter, bounding-box & operator detection review state
  const [selectedClassFilter, setSelectedClassFilter] = useState<DetectionClassFilter>('all');
  const [minConfidence, setMinConfidence] = useState<number>(0);
  const [showBoxes, setShowBoxes] = useState<boolean>(true);
  const [exportFilteredOnly, setExportFilteredOnly] = useState<boolean>(false);
  const [detectionReviews, setDetectionReviews] = useState<Record<string, DetectionReviewStatus>>({});

  // Extended capabilities state (preserved across tab switches)
  const [droneMetadata, setDroneMetadata] = useState<DroneMetadata>(() =>
    createEmptyDroneMetadata(INITIAL_SCENARIO.metadata, INITIAL_SCENARIO.geoLocation, 'Unknown')
  );
  const [trueCoordInputs, setTrueCoordInputs] = useState<
    Record<string, { lat: string; lon: string }>
  >({});
  const [accuracyThresholdM, setAccuracyThresholdM] = useState<string>('');
  const [facilities, setFacilities] = useState<FacilityRecord[]>([]);
  const [videoFrames, setVideoFrames] = useState<VideoSampledFrame[]>([]);
  const [activeVideoFrameId, setActiveVideoFrameId] = useState<string | null>(null);
  const [videoIntervalSec, setVideoIntervalSec] = useState<number>(3);
  const [beforeImgSlot, setBeforeImgSlot] = useState<ComparisonImageSlot | null>(null);
  const [afterImgSlot, setAfterImgSlot] = useState<ComparisonImageSlot | null>(null);
  const [beforeAfterComparison, setBeforeAfterComparison] =
    useState<BeforeAfterComparisonResult | null>(null);

  const retryActionRef = useRef<(() => Promise<void>) | null>(null);

  const isUserUploadMode = activeDemoId === null || videoFrames.length > 0;
  const modeBadgeText = isUserUploadMode ? 'Your upload' : 'Demo data';

  useEffect(() => {
    if (!showNewMissionConfirm) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setShowNewMissionConfirm(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showNewMissionConfirm]);

  const handleSelectTab = (tab: AppTab) => {
    setActiveTab(tab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const requestGeminiFrameAnalysis = async (params: {
    base64: string;
    mimeType: string;
    fileName: string;
    gps: GeoLocationData | null;
  }): Promise<DisasterAssessment> => {
    const gpsSummary =
      params.gps?.source === 'exif-gps'
        ? `Verified EXIF GNSS position (GPS / NavIC / other): ${params.gps.latitude}, ${params.gps.longitude}`
        : 'No embedded EXIF GNSS position (GPS / NavIC / other) found in image.';

    const response = await fetch('/api/analyze', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: AbortSignal.timeout(90000),
      body: JSON.stringify({
        imageBase64: params.base64,
        mimeType: params.mimeType,
        fileName: params.fileName,
        gpsSummary,
      }),
    });

    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      if (response.status === 429) {
        throw new Error(
          data?.error || 'Too many analysis requests. Please wait a minute and click Retry.'
        );
      }
      throw new Error(
        data?.error || 'The analysis request could not be completed. Please click Retry.'
      );
    }
    return data.assessment as DisasterAssessment;
  };

  const runGeminiAnalysis = async (params: {
    base64: string;
    mimeType: string;
    fileName: string;
    gps: GeoLocationData | null;
    cacheKey?: {
      fileName: string;
      fileSizeBytes: number;
      contentHash: string;
    };
  }) => {
    if (isAnalyzing) return;

    retryActionRef.current = () => runGeminiAnalysis(params);
    setIsAnalyzing(true);
    setAnalysisProgressLabel('Analysing image…');
    setAnalysisError(null);
    setCanRetry(false);
    setFromCache(false);
    setAnalysisCompletedFlag(false);
    setSelectedObjectId(null);

    try {
      const nextAssessment = await requestGeminiFrameAnalysis(params);
      if (params.cacheKey) {
        sessionAnalysisCache.set(params.cacheKey, nextAssessment);
      }
      setAssessment(nextAssessment);
      setAnalysisCompletedFlag(true);
    } catch (err: unknown) {
      const friendly = toFriendlyAnalysisError(err);
      setAnalysisError(friendly.message);
      setCanRetry(friendly.retryable);
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgressLabel(null);
    }
  };

  const handleRetryAnalysis = async () => {
    if (isAnalyzing || !retryActionRef.current) return;
    await retryActionRef.current();
  };

  const handleConfirmNewMission = () => {
    setShowNewMissionConfirm(false);
    setActiveDemoId(null);
    setImageUrl('');
    setUploadedBase64(null);
    setMetadata(EMPTY_METADATA);
    setGeoLocation(null);
    setAssessment(null);
    setIsAnalyzing(false);
    setAnalysisProgressLabel(null);
    setAnalysisError(null);
    setCanRetry(false);
    retryActionRef.current = null;
    setFromCache(false);
    setAnalysisCompletedFlag(false);
    setSelectedObjectId(null);
    setDroneMetadata(createEmptyDroneMetadata(undefined, null, 'Unknown'));
    setTrueCoordInputs({});
    setAccuracyThresholdM('');
    setFacilities([]);
    setVideoFrames([]);
    setActiveVideoFrameId(null);
    setBeforeImgSlot(null);
    setAfterImgSlot(null);
    setBeforeAfterComparison(null);
    setDetectionReviews({});
    setSelectedClassFilter('all');
    setMinConfidence(0);
    setShowBoxes(true);
    setExportFilteredOnly(false);
  };

  const handleSelectDemo = (scenario: DemoScenario) => {
    if (isAnalyzing) return;
    setActiveDemoId(scenario.id);
    setVideoFrames([]);
    setActiveVideoFrameId(null);
    setImageUrl(scenario.imageUrl);
    setUploadedBase64(null);
    setMetadata(scenario.metadata);
    setGeoLocation(scenario.geoLocation);
    setAssessment(scenario.baselineAssessment);
    setDroneMetadata(
      createEmptyDroneMetadata(scenario.metadata, scenario.geoLocation, 'Unknown')
    );
    setTrueCoordInputs({});
    setDetectionReviews({});
    setAnalysisError(null);
    setCanRetry(false);
    retryActionRef.current = null;
    setFromCache(false);
    setAnalysisCompletedFlag(false);
    setSelectedObjectId(null);
  };

  const handleUploadFile = async (file: File) => {
    if (isAnalyzing) return;
    setAnalysisError(null);
    setCanRetry(false);
    setFromCache(false);
    setAnalysisCompletedFlag(false);
    setSelectedObjectId(null);

    try {
      const [extracted, contentHash] = await Promise.all([
        extractImageAndExif(file),
        computeContentHash(file),
      ]);

      const cacheKey = {
        fileName: file.name,
        fileSizeBytes: file.size,
        contentHash,
      };

      // Only transition active state once file validation succeeds
      setActiveDemoId(null);
      setVideoFrames([]);
      setActiveVideoFrameId(null);
      setImageUrl(extracted.dataUrl);
      setUploadedBase64(extracted.base64);
      setMetadata(extracted.metadata);
      // Never invent coordinates when uploaded image lacks EXIF GNSS position
      setGeoLocation(extracted.gpsLocation);
      setDroneMetadata(
        createEmptyDroneMetadata(
          extracted.metadata,
          extracted.gpsLocation,
          droneMetadata.positioningSource
        )
      );
      setTrueCoordInputs({});
      setDetectionReviews({});

      const cached = sessionAnalysisCache.get(cacheKey);
      if (cached) {
        retryActionRef.current = () =>
          runGeminiAnalysis({
            base64: extracted.base64,
            mimeType: extracted.metadata.mimeType,
            fileName: extracted.metadata.fileName,
            gps: extracted.gpsLocation,
            cacheKey,
          });
        setAssessment(cached.assessment);
        setFromCache(true);
        setAnalysisCompletedFlag(true);
        return;
      }

      setAssessment(null);

      await runGeminiAnalysis({
        base64: extracted.base64,
        mimeType: extracted.metadata.mimeType,
        fileName: extracted.metadata.fileName,
        gps: extracted.gpsLocation,
        cacheKey,
      });
    } catch (err: unknown) {
      const friendly = toFriendlyAnalysisError(err);
      setAnalysisError(friendly.message);
      setCanRetry(friendly.retryable);
    }
  };

  const handleUploadVideo = async (file: File, intervalSeconds: number) => {
    if (isAnalyzing) return;
    retryActionRef.current = () => handleUploadVideo(file, intervalSeconds);
    setAnalysisError(null);
    setCanRetry(false);
    setFromCache(false);
    setAnalysisCompletedFlag(false);
    setSelectedObjectId(null);
    setIsAnalyzing(true);
    setAnalysisProgressLabel('Sampling video frames…');

    try {
      const sampled = await sampleVideoFrames(
        file,
        intervalSeconds,
        10,
        (current, total) => {
          setAnalysisProgressLabel(`Extracting video frame ${current} of ${total}…`);
        }
      );

      setActiveDemoId(null);
      setVideoIntervalSec(intervalSeconds);
      setVideoFrames(sampled);
      setActiveVideoFrameId(sampled[0]?.id ?? null);
      setImageUrl(sampled[0]?.dataUrl ?? '');
      setUploadedBase64(sampled[0]?.base64 ?? null);

      const videoMeta: ImageMetadataInfo = {
        fileName: file.name,
        mimeType: file.type || 'video/mp4',
        fileSizeBytes: file.size,
        width: sampled[0]?.width,
        height: sampled[0]?.height,
        hasExifGps: false,
      };
      setMetadata(videoMeta);
      setGeoLocation(null);
      setDroneMetadata(
        createEmptyDroneMetadata(videoMeta, null, droneMetadata.positioningSource)
      );
      setTrueCoordInputs({});
      setDetectionReviews({});
      setAssessment(null);

      const analyzedFrames: VideoSampledFrame[] = [...sampled];
      let firstAssessment: DisasterAssessment | null = null;
      let firstSuccessIdx = -1;
      let lastFrameErr: string | null = null;

      for (let i = 0; i < analyzedFrames.length; i++) {
        const frame = analyzedFrames[i];
        setAnalysisProgressLabel(
          `Analysing frame ${i + 1} of ${analyzedFrames.length}…`
        );
        try {
          const frameAssessment = await requestGeminiFrameAnalysis({
            base64: frame.base64,
            mimeType: frame.mimeType,
            fileName: `${file.name} @ ${frame.timestampLabel}`,
            gps: null,
          });
          const taggedAssessment: DisasterAssessment = {
            ...frameAssessment,
            detectedObjects: frameAssessment.detectedObjects.map((det) => ({
              ...det,
              id: `f${frame.frameIndex}-${det.id}`,
              videoTimestampSec: frame.timestampSec,
              timestamp: frame.timestampLabel,
              sourceFileName: file.name,
            })),
          };
          analyzedFrames[i] = { ...frame, assessment: taggedAssessment };
          if (!firstAssessment) {
            firstAssessment = taggedAssessment;
            firstSuccessIdx = i;
          }
          setVideoFrames([...analyzedFrames]);
        } catch (frameErr: unknown) {
          const friendly = toFriendlyAnalysisError(frameErr);
          lastFrameErr = friendly.message;
          analyzedFrames[i] = { ...frame, error: friendly.message };
          setVideoFrames([...analyzedFrames]);
        }
      }

      if (firstAssessment && firstSuccessIdx >= 0) {
        const activeFrame = analyzedFrames[firstSuccessIdx];
        setActiveVideoFrameId(activeFrame.id);
        setImageUrl(activeFrame.dataUrl);
        setUploadedBase64(activeFrame.base64);
        setAssessment(firstAssessment);
        setAnalysisCompletedFlag(true);
      } else if (lastFrameErr) {
        setAnalysisError(lastFrameErr);
        setCanRetry(true);
      }
    } catch (err: unknown) {
      const friendly = toFriendlyAnalysisError(err);
      setAnalysisError(friendly.message);
      setCanRetry(friendly.retryable);
    } finally {
      setIsAnalyzing(false);
      setAnalysisProgressLabel(null);
    }
  };

  const handleSelectVideoFrame = (frameId: string) => {
    const found = videoFrames.find((f) => f.id === frameId);
    if (!found) return;
    setActiveVideoFrameId(found.id);
    setImageUrl(found.dataUrl);
    setUploadedBase64(found.base64);
    setAssessment(found.assessment);
    setSelectedObjectId(null);
  };

  const handleRunLiveOnCurrent = async () => {
    if (isAnalyzing || !imageUrl) return;
    retryActionRef.current = handleRunLiveOnCurrent;
    setAnalysisError(null);
    setCanRetry(false);
    setFromCache(false);
    setAnalysisCompletedFlag(false);

    try {
      let base64 = uploadedBase64;
      let mimeType = metadata.mimeType;

      if (!base64) {
        const converted = await urlToBase64(imageUrl);
        base64 = converted.base64;
        mimeType = converted.mimeType;
      }

      await runGeminiAnalysis({
        base64,
        mimeType,
        fileName: metadata.fileName,
        gps: geoLocation,
      });
    } catch (err: unknown) {
      const friendly = toFriendlyAnalysisError(err);
      setAnalysisError(friendly.message);
      setCanRetry(friendly.retryable);
    }
  };

  const handleUpdateReview = (
    recId: string,
    reviewStatus: HumanReviewStatus,
    operatorNote?: string
  ) => {
    setAssessment((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        recommendations: prev.recommendations.map((rec) =>
          rec.id === recId
            ? {
                ...rec,
                reviewStatus,
                operatorNote: operatorNote !== undefined ? operatorNote : rec.operatorNote,
              }
            : rec
        ),
      };
    });
  };

  const handleUpdateDetectionReview = (
    detId: string,
    status: DetectionReviewStatus
  ) => {
    setDetectionReviews((prev) => ({
      ...prev,
      [detId]: status,
    }));
  };

  const handleChangeTrueCoord = (
    detId: string,
    field: 'lat' | 'lon',
    value: string
  ) => {
    setTrueCoordInputs((prev) => ({
      ...prev,
      [detId]: {
        lat: field === 'lat' ? value : prev[detId]?.lat ?? '',
        lon: field === 'lon' ? value : prev[detId]?.lon ?? '',
      },
    }));
  };

  const handleSelectObject = (id: string | null) => {
    setSelectedObjectId(id);
    if (id && videoFrames.length > 0) {
      const match = /^f(\d+)-/.exec(id);
      if (match) {
        const frameIdx = Number(match[1]);
        const targetFrame = videoFrames.find((f) => f.frameIndex === frameIdx);
        if (targetFrame && targetFrame.id !== activeVideoFrameId) {
          setActiveVideoFrameId(targetFrame.id);
          setImageUrl(targetFrame.dataUrl);
          setUploadedBase64(targetFrame.base64);
          setAssessment(targetFrame.assessment);
        }
      }
    }
  };

  // Enrich detections with objectClass, operatorReview, sourceFileName, timestamp, positioningSource, and nadir drone georeference
  const enrichedDetections: DetectedObject[] = useMemo(() => {
    const rawDetections: DetectedObject[] =
      videoFrames.length > 0
        ? videoFrames.flatMap((f) => f.assessment?.detectedObjects ?? [])
        : assessment?.detectedObjects ?? [];

    const fallbackTimestamp =
      assessment?.analyzedAt ?? metadata.capturedAt ?? new Date().toISOString();

    return rawDetections.map((det) => {
      const enriched = enrichDetectionWithGeoref(
        det,
        det.sourceFileName ?? metadata.fileName,
        det.timestamp ?? fallbackTimestamp,
        droneMetadata
      );
      return {
        ...enriched,
        operatorReview: detectionReviews[det.id] ?? det.operatorReview ?? 'Unreviewed',
      };
    });
  }, [assessment, videoFrames, metadata.fileName, metadata.capturedAt, droneMetadata, detectionReviews]);

  const filteredDetections = useMemo(
    () =>
      filterDetections(enrichedDetections, {
        selectedClass: selectedClassFilter,
        minConfidence,
      }),
    [enrichedDetections, selectedClassFilter, minConfidence]
  );

  const visibleWorkspaceDetections = useMemo(() => {
    const frameRaw = assessment?.detectedObjects ?? [];
    return filterDetections(frameRaw, {
      selectedClass: selectedClassFilter,
      minConfidence,
    });
  }, [assessment, selectedClassFilter, minConfidence]);

  const nearestMatches = useMemo(
    () => findNearestFacilities(enrichedDetections, facilities),
    [enrichedDetections, facilities]
  );

  const accuracyResults: AccuracyCheckEntry[] = useMemo(() => {
    return enrichedDetections.filter(hasRealDetectionLocation).map((det) => {
      const loc = det.location as { latitude: number; longitude: number };
      const input = trueCoordInputs[det.id] ?? { lat: '', lon: '' };
      const tLat = Number(input.lat);
      const tLon = Number(input.lon);
      const valid =
        input.lat.trim() !== '' &&
        input.lon.trim() !== '' &&
        Number.isFinite(tLat) &&
        Number.isFinite(tLon) &&
        Math.abs(tLat) <= 90 &&
        Math.abs(tLon) <= 180;

      return {
        detectionId: det.id,
        detectionLabel: det.label,
        estimatedLat: loc.latitude,
        estimatedLon: loc.longitude,
        trueLat: input.lat,
        trueLon: input.lon,
        errorMeters: valid
          ? haversineDistanceMeters(loc.latitude, loc.longitude, tLat, tLon)
          : null,
      };
    });
  }, [enrichedDetections, trueCoordInputs]);

  const meanErrorMeters = useMemo(() => {
    const validErrors = accuracyResults
      .map((r) => r.errorMeters)
      .filter((e): e is number => e !== null);
    return computeMeanErrorMeters(validErrors);
  }, [accuracyResults]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F8FB] text-[#0B1F3A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={handleSelectTab}
        onOpenReport={() => handleSelectTab('report')}
        hasAssessment={assessment !== null}
        isUserUploadMode={isUserUploadMode}
        isAnalyzing={isAnalyzing}
        onRequestNewMission={() => setShowNewMissionConfirm(true)}
      />

      {/* New Mission Confirmation Modal */}
      {showNewMissionConfirm && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-mission-dialog-title"
          className="no-print fixed inset-0 z-50 bg-[#0B1F3A]/65 flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl shadow-xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-amber-50 border border-amber-200 text-[#B45309] shrink-0">
                <AlertTriangle className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1.5">
                <h2
                  id="new-mission-dialog-title"
                  className="text-lg font-bold text-[#0B1F3A]"
                >
                  Start a New Mission?
                </h2>
                <p className="text-sm text-slate-700 leading-relaxed">
                  This will clear all active uploads, sampled video frames, detections, drone coordinates, accuracy checks, facility lists, comparisons, and report previews from the workspace.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setShowNewMissionConfirm(false)}
                className="px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmNewMission}
                className="px-4 py-2 text-sm font-semibold rounded-lg bg-[#B91C1C] text-white hover:bg-[#991B1B]"
              >
                Clear &amp; Start New Mission
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="flex-1 flex w-full max-w-[1600px] mx-auto">
        <Sidebar activeTab={activeTab} onSelectTab={handleSelectTab} />

        <div className="flex-1 min-w-0 flex flex-col">
          <main className="flex-1 px-4 sm:px-6 py-6">
            <div
              id="main-tabpanel"
              role="tabpanel"
              aria-labelledby={`tab-${activeTab}`}
              className="space-y-6"
            >
              {activeTab === 'overview' && (
                <>
                  <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1.5 max-w-3xl">
                      <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A]">
                        Disaster Reconnaissance &amp; Assessment Overview
                      </h1>
                      <p className="text-sm text-slate-700 leading-relaxed">
                        Inspect flood and disaster imagery or short video frames, evaluate damage severity, check GNSS position (GPS / NavIC / other) and facility context, and export verifiable reports.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <span
                        className={`inline-flex items-center px-3 py-1.5 rounded-lg text-sm font-semibold border ${
                          isUserUploadMode
                            ? 'bg-teal-50 border-teal-300 text-[#0F766E]'
                            : 'bg-amber-50 border-amber-300 text-[#92400E]'
                        }`}
                      >
                        {modeBadgeText}
                      </span>
                      <span className="text-sm font-medium text-slate-700">
                        {assessment?.analysisSource === 'gemini-vision'
                          ? 'Live Gemini Vision'
                          : assessment
                            ? 'Demo Baseline'
                            : 'No active assessment'}
                      </span>
                    </div>
                  </div>

                  <OverviewStrip
                    assessment={assessment}
                    geoLocation={geoLocation}
                    isAnalyzing={isAnalyzing}
                  />

                  <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="text-sm text-slate-700">
                      {assessment ? (
                        <>
                          <strong className="font-semibold text-[#0B1F3A]">
                            Active Source:
                          </strong>{' '}
                          {metadata.fileName} · {enrichedDetections.length} detection group(s)
                        </>
                      ) : (
                        <span>
                          <strong className="font-semibold text-[#0B1F3A]">
                            Empty Mission:
                          </strong>{' '}
                          Upload an image in Analyse to begin, or load a demonstration scenario.
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSelectTab('analyse')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors"
                      >
                        Open Analyse Tab
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                      {!assessment && (
                        <button
                          type="button"
                          onClick={() => handleSelectDemo(INITIAL_SCENARIO)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 transition-colors"
                        >
                          Load Demo Scenario
                        </button>
                      )}
                      {assessment && (
                        <button
                          type="button"
                          onClick={() => handleSelectTab('report')}
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 transition-colors"
                        >
                          Go to Report
                        </button>
                      )}
                    </div>
                  </div>
                </>
              )}

              {activeTab === 'analyse' && (
                <>
                  {analysisCompletedFlag && !isAnalyzing && assessment && (
                    <div
                      role="status"
                      className="px-5 py-3.5 rounded-xl bg-teal-50 border border-teal-300 flex flex-wrap items-center justify-between gap-3 text-sm text-teal-950"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <CheckCircle2
                          className="w-4 h-4 text-[#0F766E] shrink-0"
                          aria-hidden="true"
                        />
                        Analysis completed ({enrichedDetections.length} detection groups). Your results are ready for review and export.
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('report')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
                      >
                        Go to Report
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <ImageryWorkspace
                    imageUrl={imageUrl}
                    metadata={metadata}
                    assessment={assessment}
                    visibleDetections={visibleWorkspaceDetections}
                    showOverlays={showBoxes}
                    onToggleOverlays={() => setShowBoxes((prev) => !prev)}
                    demoScenarios={DEMO_SCENARIOS}
                    activeDemoId={activeDemoId}
                    isAnalyzing={isAnalyzing}
                    analysisProgressLabel={analysisProgressLabel}
                    analysisError={analysisError}
                    canRetry={canRetry}
                    onRetryAnalysis={handleRetryAnalysis}
                    fromCache={fromCache}
                    selectedObjectId={selectedObjectId}
                    onSelectObject={handleSelectObject}
                    onSelectDemo={handleSelectDemo}
                    onUploadFile={handleUploadFile}
                    onUploadVideo={handleUploadVideo}
                    videoFrames={videoFrames}
                    activeVideoFrameId={activeVideoFrameId}
                    onSelectVideoFrame={handleSelectVideoFrame}
                    onRunLiveAnalysis={handleRunLiveOnCurrent}
                    onGoToReport={() => handleSelectTab('report')}
                  />

                  <DroneGeorefAndAccuracyPanel
                    mode="drone"
                    droneMetadata={droneMetadata}
                    onChangeDroneMetadata={setDroneMetadata}
                    onResetFromExif={() =>
                      setDroneMetadata(
                        createEmptyDroneMetadata(
                          metadata,
                          geoLocation,
                          droneMetadata.positioningSource
                        )
                      )
                    }
                    detections={enrichedDetections}
                    trueCoordInputs={trueCoordInputs}
                    onChangeTrueCoord={handleChangeTrueCoord}
                  />

                  <DamageAndDetections
                    assessment={assessment}
                    detections={enrichedDetections}
                    isAnalyzing={isAnalyzing}
                    selectedObjectId={selectedObjectId}
                    onSelectObject={handleSelectObject}
                    selectedClassFilter={selectedClassFilter}
                    onChangeClassFilter={setSelectedClassFilter}
                    minConfidence={minConfidence}
                    onChangeMinConfidence={setMinConfidence}
                    showBoxes={showBoxes}
                    onToggleBoxes={() => setShowBoxes((prev) => !prev)}
                    exportFilteredOnly={exportFilteredOnly}
                    onToggleExportFilteredOnly={setExportFilteredOnly}
                    onUpdateDetectionReview={handleUpdateDetectionReview}
                  />
                </>
              )}

              {activeTab === 'map' && (
                <>
                  <GeoLocationMap
                    geoLocation={geoLocation}
                    georefDetections={enrichedDetections}
                    facilities={facilities}
                    disasterType={assessment?.disasterType}
                  />

                  <FacilityContextPanel
                    facilities={facilities}
                    nearestMatches={nearestMatches}
                    onSetFacilities={setFacilities}
                  />
                </>
              )}

              {activeTab === 'compare' && (
                <BeforeAfterComparison
                  activeImageUrl={imageUrl}
                  activeFileName={metadata.fileName}
                  comparison={beforeAfterComparison}
                  onSetComparison={setBeforeAfterComparison}
                  beforeImg={beforeImgSlot}
                  afterImg={afterImgSlot}
                  onSetBeforeImg={setBeforeImgSlot}
                  onSetAfterImg={setAfterImgSlot}
                />
              )}

              {activeTab === 'pipeline' && (
                <>
                  <AgenticPipelineView
                    assessment={assessment}
                    detections={enrichedDetections}
                    geoLocation={geoLocation}
                    facilities={facilities}
                    nearestMatches={nearestMatches}
                    sourceFileName={metadata.fileName}
                    videoFrameCount={videoFrames.length}
                    isAnalyzing={isAnalyzing}
                  />

                  <ResponseRecommendations
                    assessment={assessment}
                    detections={enrichedDetections}
                    nearestMatches={nearestMatches}
                    hasFacilityData={facilities.length > 0}
                    isAnalyzing={isAnalyzing}
                    onUpdateReview={handleUpdateReview}
                  />
                </>
              )}

              {activeTab === 'accuracy' && (
                <DroneGeorefAndAccuracyPanel
                  mode="accuracy"
                  droneMetadata={droneMetadata}
                  onChangeDroneMetadata={setDroneMetadata}
                  onResetFromExif={() =>
                    setDroneMetadata(
                      createEmptyDroneMetadata(
                        metadata,
                        geoLocation,
                        droneMetadata.positioningSource
                      )
                    )
                  }
                  detections={enrichedDetections}
                  trueCoordInputs={trueCoordInputs}
                  onChangeTrueCoord={handleChangeTrueCoord}
                  targetThresholdM={accuracyThresholdM}
                  onChangeTargetThresholdM={setAccuracyThresholdM}
                />
              )}

              {activeTab === 'report' && (
                <ReportModal
                  isOpen
                  inline
                  assessment={assessment}
                  detections={enrichedDetections}
                  filteredDetections={filteredDetections}
                  exportFilteredOnly={exportFilteredOnly}
                  onToggleExportFilteredOnly={setExportFilteredOnly}
                  geoLocation={geoLocation}
                  metadata={metadata}
                  imageUrl={imageUrl}
                  droneMetadata={droneMetadata}
                  accuracyResults={accuracyResults}
                  meanErrorMeters={meanErrorMeters}
                  videoFrameCount={videoFrames.length}
                  videoIntervalSec={videoFrames.length > 0 ? videoIntervalSec : undefined}
                  comparison={beforeAfterComparison}
                  facilities={facilities}
                  nearestMatches={nearestMatches}
                />
              )}

              {activeTab === 'chennai' && (
                <>
                  {analysisCompletedFlag && !isAnalyzing && assessment && (
                    <div
                      role="status"
                      className="px-5 py-3.5 rounded-xl bg-teal-50 border border-teal-300 flex flex-wrap items-center justify-between gap-3 text-sm text-teal-950"
                    >
                      <span className="inline-flex items-center gap-2 font-medium">
                        <CheckCircle2
                          className="w-4 h-4 text-[#0F766E] shrink-0"
                          aria-hidden="true"
                        />
                        Chennai image analysis completed ({enrichedDetections.length} detection groups).
                      </span>
                      <button
                        type="button"
                        onClick={() => handleSelectTab('report')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors whitespace-nowrap shrink-0"
                      >
                        Go to Report
                        <ArrowRight className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}

                  <ChennaiView
                    facilities={facilities}
                    nearestMatches={nearestMatches}
                    georefDetections={enrichedDetections}
                    assessment={assessment}
                    imageUrl={imageUrl}
                    fileName={metadata.fileName}
                    isAnalyzing={isAnalyzing}
                    analysisError={analysisError}
                    onSetFacilities={setFacilities}
                    onAnalyzeChennaiImage={handleUploadFile}
                    onRetryAnalysis={canRetry ? handleRetryAnalysis : undefined}
                    onOpenConsoleTab={() => handleSelectTab('analyse')}
                    onGoToReport={() => handleSelectTab('report')}
                  />
                </>
              )}

              {activeTab === 'helplines' && <EmergencyHelplinesView />}

              {activeTab === 'isro-hub' && (
                <IsroIntelligenceHub assessment={assessment} geoLocation={geoLocation} />
              )}

              {activeTab === 'about' && <AboutView />}
            </div>
          </main>

          <footer className="no-print border-t border-slate-200 bg-white mt-8">
            <div className="px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-700">
              <span>
                Reference links to ISRO Bhuvan, MOSDAC and ISRO disaster management. Not affiliated with ISRO. No live ISRO data used.
              </span>
              <span>
                All AI detections, approximate georeferences, and response actions are advisory and subject to human operator verification.
              </span>
            </div>
          </footer>
        </div>
      </div>
    </div>
  );
}
