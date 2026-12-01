import React, { useEffect, useState } from 'react';
import { Download, FileCode2, MapPin, Printer, Table2, X } from 'lucide-react';
import {
  AccuracyCheckEntry,
  BeforeAfterComparisonResult,
  DetectedObject,
  DisasterAssessment,
  DroneMetadata,
  FacilityRecord,
  GeoLocationData,
  ImageMetadataInfo,
  NearestFacilityMatch,
} from '../types/assessment';
import {
  buildDetectionsCsv,
  buildDetectionsGeoJson,
  hasRealDetectionLocation,
} from '../utils/detectionExport';
import { APPROXIMATE_GEOREF_LABEL, mapCategoryToObjectClass } from '../utils/georeference';
import { buildHtmlReport, triggerFileDownload } from '../utils/reportGenerator';

interface ReportModalProps {
  isOpen: boolean;
  onClose?: () => void;
  inline?: boolean;
  assessment: DisasterAssessment | null;
  detections?: DetectedObject[];
  filteredDetections?: DetectedObject[];
  exportFilteredOnly?: boolean;
  onToggleExportFilteredOnly?: (val: boolean) => void;
  geoLocation: GeoLocationData | null;
  metadata: ImageMetadataInfo;
  imageUrl: string;
  droneMetadata?: DroneMetadata;
  accuracyResults?: AccuracyCheckEntry[];
  meanErrorMeters?: number | null;
  videoFrameCount?: number;
  videoIntervalSec?: number;
  comparison?: BeforeAfterComparisonResult | null;
  facilities?: FacilityRecord[];
  nearestMatches?: NearestFacilityMatch[];
}

export const ReportModal: React.FC<ReportModalProps> = ({
  isOpen,
  onClose,
  inline = false,
  assessment,
  detections,
  filteredDetections,
  exportFilteredOnly = false,
  onToggleExportFilteredOnly,
  geoLocation,
  metadata,
  imageUrl,
  droneMetadata,
  accuracyResults = [],
  meanErrorMeters = null,
  videoFrameCount = 0,
  videoIntervalSec,
  comparison = null,
  facilities = [],
  nearestMatches = [],
}) => {
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || inline || !onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, inline, onClose]);

  if (!isOpen) return null;

  if (!assessment) {
    if (!inline) return null;
    return (
      <section
        aria-label="Disaster assessment report"
        className="bg-white border border-slate-200 rounded-xl shadow-sm p-8 text-center space-y-2"
      >
        <h2 className="text-base font-semibold text-[#0B1F3A]">
          Post-Mission Disaster Assessment Report
        </h2>
        <p className="text-sm text-slate-700">
          Upload an image in Analyse to begin. Once analysed, you can preview, print, or download HTML, PDF, JSON, GeoJSON, and CSV reports here.
        </p>
      </section>
    );
  }

  const activeDetections = detections ?? assessment.detectedObjects;
  const exportTargetDetections =
    exportFilteredOnly && filteredDetections ? filteredDetections : activeDetections;
  const geotaggedCount = activeDetections.filter(hasRealDetectionLocation).length;
  const checkedAccuracy = accuracyResults.filter((r) => r.errorMeters !== null);
  const isVerifiedGnss = geoLocation?.source === 'exif-gps';
  const declaredSource = droneMetadata?.positioningSource ?? 'Unknown';
  const dateSlug = new Date().toISOString().slice(0, 10);

  const rankedRecommendations = [...assessment.recommendations].sort((a, b) => {
    const rank = (p: string) =>
      p === 'P1 - Immediate' ? 1 : p === 'P2 - Urgent' ? 2 : 3;
    return rank(a.priority) - rank(b.priority);
  });

  const handleDownloadHtml = () => {
    const html = buildHtmlReport({
      assessment,
      detections: activeDetections,
      geoLocation,
      metadata,
      imageUrl,
      droneMetadata,
      accuracyResults,
      meanErrorMeters,
      videoFrameCount,
      videoIntervalSec,
      comparison,
      facilities,
      nearestMatches,
    });
    triggerFileDownload(
      html,
      `disasterlens-report-${dateSlug}.html`,
      'text/html;charset=utf-8'
    );
    setExportNotice('Downloaded HTML post-mission report.');
  };

  const handleDownloadJson = () => {
    const payload = {
      generatedAt: new Date().toISOString(),
      imageMetadata: metadata,
      geoLocation: geoLocation ?? {
        source: 'unavailable',
        message:
          'Location not provided — no EXIF GNSS position (GPS / NavIC / other) metadata found in uploaded media.',
      },
      positioningSource: declaredSource,
      positioningSourceNote:
        'Positioning source is user-declared. The app cannot verify which satellite system produced the coordinates.',
      droneMetadata: droneMetadata ?? null,
      georeferencingNotice: geotaggedCount > 0 ? APPROXIMATE_GEOREF_LABEL : null,
      videoSampling:
        videoFrameCount > 0
          ? {
              notice: 'Analysed as sampled frames, not continuous video tracking.',
              frameCount: videoFrameCount,
              intervalSeconds: videoIntervalSec ?? null,
            }
          : null,
      detections: activeDetections,
      accuracyCheck: {
        checkedCount: checkedAccuracy.length,
        meanErrorMeters,
        entries: checkedAccuracy,
      },
      beforeAfterComparison: comparison,
      geospatialContext: {
        status: facilities.length > 0 ? 'user-supplied' : 'No facility data provided',
        facilities,
        nearestMatches,
      },
      assessment,
    };
    triggerFileDownload(
      JSON.stringify(payload, null, 2),
      `disasterlens-assessment-${dateSlug}.json`,
      'application/json;charset=utf-8'
    );
    setExportNotice('Downloaded structured JSON assessment.');
  };

  const handleDownloadGeoJson = () => {
    const result = buildDetectionsGeoJson(exportTargetDetections);
    triggerFileDownload(
      result.jsonString,
      `disasterlens-detections-${dateSlug}.geojson`,
      'application/geo+json;charset=utf-8'
    );
    const scope = exportFilteredOnly ? 'filtered ' : '';
    setExportNotice(
      result.exportedCount === 0
        ? `Exported empty GeoJSON FeatureCollection (0 ${scope}detections have real/estimated coordinates).`
        : `Exported ${result.exportedCount} geotagged ${scope}detection(s) to GeoJSON (${result.skippedCount} skipped without coordinates).`
    );
  };

  const handleDownloadCsv = () => {
    const csv = buildDetectionsCsv(exportTargetDetections);
    triggerFileDownload(
      csv,
      `disasterlens-detections-${dateSlug}.csv`,
      'text/csv;charset=utf-8'
    );
    setExportNotice(
      `Exported ${exportTargetDetections.length} ${exportFilteredOnly ? 'filtered ' : ''}detection record(s) to CSV.`
    );
  };

  const handlePrint = () => {
    window.print();
  };

  const reportCard = (
    <div
      className={
        inline
          ? 'bg-white border border-slate-200 rounded-xl flex flex-col overflow-hidden shadow-sm'
          : 'bg-white border border-slate-200 rounded-xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-xl'
      }
    >
      {/* Header */}
      <div className="no-print px-6 py-4 bg-[#0B1F3A] text-white flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="report-modal-title" className="text-base font-semibold text-white">
            Post-Mission Disaster Assessment Report Preview
          </h2>
          <p className="text-sm text-slate-200 mt-0.5">
            {assessment.disasterType} · {assessment.overallSeverity} Severity ·{' '}
            {activeDetections.length} Detection Records
          </p>
        </div>
        {!inline && onClose && (
          <button
            type="button"
            onClick={onClose}
            aria-label="Close report preview"
            className="p-1.5 rounded-lg text-slate-200 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Top Action Bar in inline mode for immediate downloads */}
      <div className="no-print px-6 py-3.5 border-b border-slate-200 bg-[#F6F8FB] flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm font-medium text-slate-700">
            Export full report or detection records:
          </span>
          {onToggleExportFilteredOnly && filteredDetections && (
            <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0B1F3A] cursor-pointer select-none">
              <input
                type="checkbox"
                checked={exportFilteredOnly}
                onChange={(e) => onToggleExportFilteredOnly(e.target.checked)}
                className="w-4 h-4 accent-[#0F766E] rounded"
              />
              <span>
                Export filtered ({filteredDetections.length}/{activeDetections.length})
              </span>
            </label>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadGeoJson}
            disabled={exportTargetDetections.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <MapPin className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Download GeoJSON
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={exportTargetDetections.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Table2 className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Download CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <FileCode2 className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Download JSON
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Print / Save as PDF
          </button>
          <button
            type="button"
            onClick={handleDownloadHtml}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            Download HTML Report
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="no-print px-6 py-2.5 bg-teal-50 border-b border-teal-200 text-sm font-medium text-teal-950">
          {exportNotice}
        </div>
      )}

      {/* Report Body */}
      <div
        className={
          inline
            ? 'p-6 space-y-6 text-sm text-slate-800'
            : 'p-6 overflow-y-auto space-y-6 text-sm text-slate-800'
        }
      >
        <div
          className={`px-4 py-3 rounded-lg border text-sm space-y-1.5 ${
            isVerifiedGnss
              ? 'bg-teal-50 border-teal-200 text-teal-950'
              : geoLocation
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-[#F6F8FB] border-slate-200 text-slate-800'
          }`}
        >
          <div>
            <strong className="font-semibold">Location Provenance: </strong>
            {geoLocation
              ? isVerifiedGnss
                ? `Verified EXIF GNSS position (GPS / NavIC / other) (${geoLocation.latitude.toFixed(6)}, ${geoLocation.longitude.toFixed(6)})`
                : `Simulated Demonstration Location (${geoLocation.latitude.toFixed(4)}, ${geoLocation.longitude.toFixed(4)}) — ${geoLocation.locationLabel}`
              : 'GNSS position (GPS / NavIC / other) Metadata Unavailable — Uploaded image/video has no embedded EXIF coordinates.'}
          </div>
          <div>
            <strong className="font-semibold">
              Positioning source (as reported by the device):{' '}
            </strong>
            {declaredSource} — Positioning source is user-declared. The app cannot verify which satellite system produced the coordinates.
          </div>
        </div>

        {videoFrameCount > 0 && (
          <div className="px-4 py-3 rounded-lg border bg-amber-50 border-amber-300 text-amber-950 text-sm">
            <strong className="font-semibold text-[#92400E]">
              Analysed as sampled frames, not continuous video tracking.
            </strong>{' '}
            ({videoFrameCount} frames sampled
            {videoIntervalSec ? ` at ${videoIntervalSec}s intervals` : ''})
          </div>
        )}

        {geotaggedCount > 0 && (
          <div className="px-4 py-3 rounded-lg border bg-amber-50 border-amber-300 text-amber-950 text-sm">
            <strong className="font-semibold text-[#92400E]">
              Drone Georeferencing ({geotaggedCount} detection(s)):
            </strong>{' '}
            {APPROXIMATE_GEOREF_LABEL}.
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5 items-start">
          <img
            src={imageUrl}
            alt="Report imagery preview"
            referrerPolicy="no-referrer"
            className="w-full h-56 object-cover rounded-lg border border-slate-200"
          />
          <div className="space-y-2.5">
            <div className="text-sm text-slate-700 tabular-nums font-medium">
              File: {metadata.fileName} · Source:{' '}
              {assessment.analysisSource === 'gemini-vision'
                ? 'Gemini Vision'
                : 'Demo Baseline'}
            </div>
            <h3 className="text-base font-semibold text-[#0B1F3A]">
              Executive Assessment
            </h3>
            <p className="text-sm text-slate-700 leading-relaxed">
              {assessment.severitySummary}
            </p>
            <p className="text-sm text-slate-700 leading-relaxed">
              <strong className="font-semibold text-[#0B1F3A]">Footprint: </strong>
              {assessment.affectedAreaSummary}
            </p>
          </div>
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#0B1F3A] mb-2">
            Detection Records ({activeDetections.length} records)
          </h4>
          <div className="border border-slate-200 rounded-lg overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead className="bg-[#F6F8FB] border-b border-slate-200 text-slate-700">
                <tr>
                  <th className="py-2.5 px-3">Label</th>
                  <th className="py-2.5 px-3">Class</th>
                  <th className="py-2.5 px-3 text-right">Conf.</th>
                  <th className="py-2.5 px-3">Operator review</th>
                  <th className="py-2.5 px-3">Location &amp; Positioning Source</th>
                  <th className="py-2.5 px-3">Source / Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {activeDetections.map((obj) => {
                  const objClass =
                    obj.objectClass ?? mapCategoryToObjectClass(obj.category);
                  const hasLoc =
                    obj.location &&
                    obj.location !== 'Location not provided' &&
                    typeof obj.location === 'object';
                  return (
                    <tr key={obj.id}>
                      <td className="py-2.5 px-3 font-medium text-[#0B1F3A]">
                        {obj.label} (×{obj.count})
                      </td>
                      <td className="py-2.5 px-3 text-slate-700">{objClass}</td>
                      <td className="py-2.5 px-3 text-right tabular-nums">
                        {obj.confidence}%
                      </td>
                      <td className="py-2.5 px-3 font-medium text-[#0B1F3A]">
                        {obj.operatorReview ?? 'Unreviewed'}
                      </td>
                      <td className="py-2.5 px-3 tabular-nums text-slate-700">
                        <div>
                          {hasLoc
                            ? `${(obj.location as { latitude: number }).latitude.toFixed(5)}, ${(obj.location as { longitude: number }).longitude.toFixed(5)}`
                            : 'Location not provided'}
                        </div>
                        <div className="text-sm text-slate-700">
                          Source: {obj.positioningSource ?? declaredSource}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-sm text-slate-700">
                        {obj.sourceFileName ?? metadata.fileName}
                        {typeof obj.videoTimestampSec === 'number'
                          ? ` · ${obj.videoTimestampSec.toFixed(1)}s`
                          : ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {checkedAccuracy.length > 0 && (
          <div className="border border-slate-200 rounded-lg p-4 text-sm space-y-2 bg-[#F6F8FB]">
            <div className="font-semibold text-[#0B1F3A]">
              Haversine Accuracy Check ({checkedAccuracy.length} detections) · Mean Error:{' '}
              <span className="tabular-nums">
                {meanErrorMeters !== null ? `${meanErrorMeters.toFixed(2)} m` : 'N/A'}
              </span>
            </div>
            <div className="space-y-1 tabular-nums text-slate-700">
              {checkedAccuracy.map((r) => (
                <div key={r.detectionId}>
                  {r.detectionLabel}: est ({r.estimatedLat.toFixed(5)},{' '}
                  {r.estimatedLon.toFixed(5)}) vs true ({r.trueLat}, {r.trueLon}) →{' '}
                  {r.errorMeters!.toFixed(2)} m
                </div>
              ))}
            </div>
          </div>
        )}

        {comparison && (
          <div className="border border-amber-300 rounded-lg p-4 text-sm space-y-1.5 bg-amber-50/60">
            <div className="font-semibold text-[#92400E]">
              Before / After Change Comparison — {comparison.label}
            </div>
            <div className="text-sm text-slate-700">
              {comparison.beforeFileName} → {comparison.afterFileName}
            </div>
            <p className="text-slate-800 leading-relaxed">{comparison.summary}</p>
          </div>
        )}

        <div className="border border-slate-200 rounded-lg p-4 text-sm space-y-1.5 bg-[#F6F8FB]">
          <div className="font-semibold text-[#0B1F3A]">
            Geospatial Facility Context (User-Supplied Only)
          </div>
          {facilities.length === 0 ? (
            <p className="text-slate-700">No facility data provided.</p>
          ) : (
            <p className="text-slate-700">
              {facilities.length} facility record(s) loaded · {nearestMatches.length}{' '}
              nearest-facility match(es) calculated.
            </p>
          )}
        </div>

        <div>
          <h4 className="text-sm font-semibold text-[#0B1F3A] mb-2">
            Ranked Recommendations &amp; Operator Verification
          </h4>
          <div className="space-y-3">
            {rankedRecommendations.map((rec, idx) => (
              <div
                key={rec.id}
                className="border border-slate-200 rounded-lg p-4 text-sm space-y-1.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 font-semibold">
                  <span className="text-[#0F766E]">
                    Rank #{idx + 1} · {rec.priority} · {rec.title}
                  </span>
                  <span className="text-slate-700">
                    Status: {rec.reviewStatus}
                  </span>
                </div>
                <p className="text-slate-700">{rec.actionSteps}</p>
                <p className="text-slate-700">
                  <strong className="font-semibold text-[#0B1F3A]">Why: </strong>
                  {rec.rationale}
                </p>
                <p className="text-slate-700">
                  <strong className="font-semibold text-[#0B1F3A]">
                    Based on Detections:{' '}
                  </strong>
                  {rec.linkedObservations.join(', ') || 'Scene-level assessment'}
                </p>
                {rec.operatorNote && (
                  <p className="text-[#0B1F3A] font-medium">
                    Operator Note: {rec.operatorNote}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Footer Note */}
      <div className="no-print px-6 py-4 border-t border-slate-200 bg-[#F6F8FB] flex flex-wrap items-center justify-between gap-3">
        <span className="text-sm text-slate-700">
          Advisory assessment report · Verify coordinates and field safety before dispatch.
        </span>
      </div>
    </div>
  );

  if (inline) {
    return reportCard;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="report-modal-title"
      className="fixed inset-0 z-50 bg-[#0B1F3A]/65 flex items-center justify-center p-4 sm:p-6 overflow-y-auto"
    >
      {reportCard}
    </div>
  );
};
