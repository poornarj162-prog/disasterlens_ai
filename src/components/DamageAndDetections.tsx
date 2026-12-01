import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  HelpCircle,
  Info,
} from 'lucide-react';
import {
  DetectedObject,
  DetectionReviewStatus,
  DisasterAssessment,
} from '../types/assessment';
import {
  buildDetectionsCsv,
  buildDetectionsGeoJson,
} from '../utils/detectionExport';
import {
  DETECTION_CLASS_FILTER_OPTIONS,
  DetectionClassFilter,
  filterDetections,
  getNormalizedObjectClass,
} from '../utils/detectionFilter';
import { triggerFileDownload } from '../utils/reportGenerator';

interface DamageAndDetectionsProps {
  assessment: DisasterAssessment | null;
  detections: DetectedObject[];
  isAnalyzing: boolean;
  selectedObjectId: string | null;
  onSelectObject: (id: string | null) => void;
  selectedClassFilter: DetectionClassFilter;
  onChangeClassFilter: (val: DetectionClassFilter) => void;
  minConfidence: number;
  onChangeMinConfidence: (val: number) => void;
  showBoxes: boolean;
  onToggleBoxes: () => void;
  exportFilteredOnly: boolean;
  onToggleExportFilteredOnly: (val: boolean) => void;
  onUpdateDetectionReview: (detId: string, status: DetectionReviewStatus) => void;
}

const REVIEW_OPTIONS: DetectionReviewStatus[] = [
  'Unreviewed',
  'Confirmed',
  'Rejected',
];

function getStatusBadge(status: string): {
  textClass: string;
  icon: React.ReactNode;
} {
  if (status.includes('Destroyed') || status.includes('Collapsed')) {
    return {
      textClass: 'text-[#B91C1C] font-semibold',
      icon: <AlertOctagon className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" aria-hidden="true" />,
    };
  }
  if (status.includes('Severely')) {
    return {
      textClass: 'text-[#B45309] font-semibold',
      icon: <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />,
    };
  }
  if (status.includes('Partially')) {
    return {
      textClass: 'text-[#B45309] font-medium',
      icon: <Info className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />,
    };
  }
  if (status.includes('Passable') || status.includes('Intact')) {
    return {
      textClass: 'text-[#0F766E] font-semibold',
      icon: <CheckCircle2 className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />,
    };
  }
  return {
    textClass: 'text-slate-700 font-medium',
    icon: <HelpCircle className="w-3.5 h-3.5 text-slate-600 shrink-0" aria-hidden="true" />,
  };
}

export const DamageAndDetections: React.FC<DamageAndDetectionsProps> = ({
  assessment,
  detections,
  isAnalyzing,
  selectedObjectId,
  onSelectObject,
  selectedClassFilter,
  onChangeClassFilter,
  minConfidence,
  onChangeMinConfidence,
  showBoxes,
  onToggleBoxes,
  exportFilteredOnly,
  onToggleExportFilteredOnly,
  onUpdateDetectionReview,
}) => {
  const [activeTab, setActiveTab] = useState<'detections' | 'damage'>('detections');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const filteredDetections = filterDetections(detections, {
    selectedClass: selectedClassFilter,
    minConfidence,
  });

  const exportTargetDetections = exportFilteredOnly ? filteredDetections : detections;

  const handleDownloadGeoJson = () => {
    const result = buildDetectionsGeoJson(exportTargetDetections);
    const dateSlug = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      result.jsonString,
      `disasterlens-detections-${dateSlug}.geojson`,
      'application/geo+json;charset=utf-8'
    );
    const scopeText = exportFilteredOnly ? 'filtered ' : '';
    setExportNotice(
      result.exportedCount === 0
        ? `Exported empty GeoJSON FeatureCollection (0 ${scopeText}detections have real/estimated coordinates).`
        : `Exported ${result.exportedCount} geotagged ${scopeText}detection(s) to GeoJSON (${result.skippedCount} skipped without coordinates).`
    );
  };

  const handleDownloadCsv = () => {
    const csv = buildDetectionsCsv(exportTargetDetections);
    const dateSlug = new Date().toISOString().slice(0, 10);
    triggerFileDownload(
      csv,
      `disasterlens-detections-${dateSlug}.csv`,
      'text/csv;charset=utf-8'
    );
    setExportNotice(
      `Exported ${exportTargetDetections.length} ${exportFilteredOnly ? 'filtered ' : ''}detection record(s) to CSV.`
    );
  };

  return (
    <section
      aria-label="Detected objects and damage assessment"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col h-full"
    >
      {/* Header + View Switcher + Export Controls */}
      <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('detections')}
            className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'detections'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-slate-700 hover:text-[#0B1F3A]'
            }`}
          >
            Detected Objects ({filteredDetections.length}
            {filteredDetections.length !== detections.length ? ` of ${detections.length}` : ''})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('damage')}
            className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
              activeTab === 'damage'
                ? 'bg-[#0B1F3A] text-white'
                : 'text-slate-700 hover:text-[#0B1F3A]'
            }`}
          >
            Damage Assessment ({assessment?.infrastructureBreakdown.length ?? 0})
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <label className="inline-flex items-center gap-2 text-sm font-medium text-[#0B1F3A] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={exportFilteredOnly}
              onChange={(e) => onToggleExportFilteredOnly(e.target.checked)}
              disabled={detections.length === 0}
              className="w-4 h-4 accent-[#0F766E] rounded"
            />
            <span>Export filtered</span>
          </label>

          <button
            type="button"
            onClick={handleDownloadGeoJson}
            disabled={exportTargetDetections.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Download GeoJSON
          </button>
          <button
            type="button"
            onClick={handleDownloadCsv}
            disabled={exportTargetDetections.length === 0}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 disabled:opacity-45 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Download CSV
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="px-5 py-2.5 bg-[#F6F8FB] border-b border-slate-200 text-sm text-slate-700">
          {exportNotice}
        </div>
      )}

      {/* Body */}
      {isAnalyzing ? (
        <div className="p-5 space-y-3">
          {[1, 2, 3, 4].map((row) => (
            <div key={row} className="h-11 bg-slate-100 rounded animate-pulse" />
          ))}
        </div>
      ) : !assessment ? (
        <div className="p-8 text-center text-sm text-slate-700">
          Upload an image in Analyse to begin. Detected objects, class filters, and damage breakdowns will appear here.
        </div>
      ) : activeTab === 'detections' ? (
        <div className="flex flex-col flex-1">
          {/* Class, Confidence Slider & Bounding Box Filter Controls */}
          <div className="px-5 py-3 border-b border-slate-200 bg-[#F6F8FB] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-1.5">
              {DETECTION_CLASS_FILTER_OPTIONS.map((opt) => {
                const count =
                  opt.value === 'all'
                    ? detections.length
                    : detections.filter((d) => getNormalizedObjectClass(d) === opt.value).length;
                const isSelected = selectedClassFilter === opt.value;

                return (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => onChangeClassFilter(opt.value)}
                    className={`px-3 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      isSelected
                        ? 'bg-[#0F766E] text-white'
                        : 'bg-white border border-slate-300 text-[#0B1F3A] hover:bg-slate-50'
                    }`}
                  >
                    {opt.label} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-2.5">
                <label
                  htmlFor="confidence-filter-slider"
                  className="text-sm font-semibold text-[#0B1F3A] tabular-nums whitespace-nowrap"
                >
                  Min confidence: {minConfidence}%
                </label>
                <input
                  id="confidence-filter-slider"
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={minConfidence}
                  onChange={(e) => onChangeMinConfidence(Number(e.target.value))}
                  className="w-28 sm:w-36 accent-[#0F766E]"
                />
              </div>

              <button
                type="button"
                onClick={onToggleBoxes}
                aria-pressed={showBoxes}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                {showBoxes ? (
                  <Eye className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                ) : (
                  <EyeOff className="w-4 h-4 text-slate-600" aria-hidden="true" />
                )}
                {showBoxes ? 'Hide bounding boxes' : 'Show bounding boxes'}
              </button>
            </div>
          </div>

          {/* Detections Data Table */}
          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 text-sm font-semibold text-[#0B1F3A] bg-[#F6F8FB]">
                  <th className="py-2.5 px-4">Observation &amp; Class</th>
                  <th className="py-2.5 px-3 text-right">Count</th>
                  <th className="py-2.5 px-3 text-right">Confidence</th>
                  <th className="py-2.5 px-3">Operator review</th>
                  <th className="py-2.5 px-3">Location &amp; GNSS Source</th>
                  <th className="py-2.5 px-4">Condition &amp; Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {filteredDetections.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 px-4 text-center text-slate-700">
                      No observations match the selected class and confidence filters.
                    </td>
                  </tr>
                ) : (
                  filteredDetections.map((obj) => {
                    const isHighlighted = selectedObjectId === obj.id;
                    const objectClass = getNormalizedObjectClass(obj);
                    const reviewStatus: DetectionReviewStatus =
                      obj.operatorReview ?? 'Unreviewed';
                    const hasLoc =
                      obj.location &&
                      obj.location !== 'Location not provided' &&
                      typeof obj.location === 'object';

                    const reviewBadgeClass =
                      reviewStatus === 'Confirmed'
                        ? 'border-teal-300 bg-teal-50 text-[#0F766E]'
                        : reviewStatus === 'Rejected'
                          ? 'border-red-300 bg-red-50 text-[#B91C1C]'
                          : 'border-slate-300 bg-white text-[#0B1F3A]';

                    return (
                      <tr
                        key={obj.id}
                        onClick={() =>
                          onSelectObject(isHighlighted ? null : obj.id)
                        }
                        className={`cursor-pointer transition-colors ${
                          isHighlighted
                            ? 'bg-teal-50/70'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <td className="py-3 px-4 align-top">
                          <div className="font-semibold text-[#0B1F3A]">
                            {obj.label}
                          </div>
                          <div className="text-sm text-slate-700 mt-0.5">
                            Class: {objectClass}
                            {obj.box2d && (
                              <span className="ml-1.5 text-[#0F766E] font-medium">
                                · {isHighlighted ? 'Highlighted' : 'Boxed'}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="py-3 px-3 align-top text-right tabular-nums font-semibold text-[#0B1F3A]">
                          {obj.count}
                        </td>
                        <td className="py-3 px-3 align-top text-right tabular-nums">
                          <div className="inline-flex flex-col items-end gap-1">
                            <span className="font-semibold text-[#0B1F3A]">
                              {obj.confidence}%
                            </span>
                            <div className="w-14 h-1.5 bg-slate-200 rounded-full overflow-hidden">
                              <div
                                className="h-full bg-[#0F766E]"
                                style={{ width: `${obj.confidence}%` }}
                              />
                            </div>
                          </div>
                        </td>
                        <td
                          className="py-3 px-3 align-top"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`Operator review for ${obj.label}`}
                            value={reviewStatus}
                            onChange={(e) =>
                              onUpdateDetectionReview(
                                obj.id,
                                e.target.value as DetectionReviewStatus
                              )
                            }
                            className={`px-2.5 py-1.5 text-sm font-semibold rounded-md border ${reviewBadgeClass}`}
                          >
                            {REVIEW_OPTIONS.map((opt) => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="py-3 px-3 align-top">
                          {hasLoc ? (
                            <div className="space-y-0.5">
                              <div className="tabular-nums font-medium text-[#0B1F3A]">
                                {(obj.location as { latitude: number }).latitude.toFixed(5)},{' '}
                                {(obj.location as { longitude: number }).longitude.toFixed(5)}
                              </div>
                              <div className="text-sm text-[#92400E] leading-snug max-w-[220px]">
                                {(obj.location as { label: string }).label}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-700">Location not provided</span>
                          )}
                          <div className="text-sm text-slate-700 mt-1">
                            Source: {obj.positioningSource ?? 'Unknown'}
                          </div>
                          <div className="text-sm text-slate-700 truncate max-w-[220px]">
                            {obj.sourceFileName || ''}
                            {typeof obj.videoTimestampSec === 'number'
                              ? ` · ${obj.videoTimestampSec.toFixed(1)}s`
                              : ''}
                          </div>
                        </td>
                        <td className="py-3 px-4 align-top">
                          <div className="font-medium text-[#0B1F3A]">
                            {obj.condition}
                          </div>
                          <div className="text-slate-700 mt-0.5 leading-snug">
                            {obj.notes}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="p-5 space-y-5 overflow-y-auto flex-1">
          {/* Overall Severity Explanation */}
          <div className="pb-4 border-b border-slate-200">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {getStatusBadge(assessment.overallSeverity).icon}
                <h3 className="text-base font-semibold text-[#0B1F3A]">
                  Damage Assessment Summary — {assessment.overallSeverity}
                </h3>
              </div>
              <span className="text-sm tabular-nums text-slate-700 font-medium">
                Confidence: {assessment.severityConfidence}%
              </span>
            </div>
            <p className="mt-1.5 text-sm text-slate-700 leading-relaxed">
              {assessment.severitySummary}
            </p>
            <p className="mt-2 text-sm text-slate-700">
              <strong className="font-semibold text-[#0B1F3A]">Affected Footprint: </strong>
              {assessment.affectedAreaSummary}
            </p>
          </div>

          {/* Categorized Infrastructure Breakdown */}
          <div>
            <h4 className="text-sm font-semibold text-[#0B1F3A] mb-3">
              Categorised Infrastructure Impact
            </h4>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {assessment.infrastructureBreakdown.map((item, idx) => {
                const statusMeta = getStatusBadge(item.status);
                return (
                  <div key={`${item.category}-${idx}`} className="p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[#0B1F3A]">
                        {item.category}
                      </span>
                      <div className="flex items-center gap-2 text-sm">
                        <span className={`inline-flex items-center gap-1 ${statusMeta.textClass}`}>
                          {statusMeta.icon}
                          {item.status}
                        </span>
                        <span className="text-slate-400" aria-hidden="true">
                          ·
                        </span>
                        <span className="tabular-nums text-slate-700">
                          {item.confidence}% conf.
                        </span>
                      </div>
                    </div>
                    <p className="mt-1 text-sm font-medium text-[#0B1F3A]">
                      {item.affectedExtent}
                    </p>
                    <p className="mt-1 text-sm text-slate-700 leading-relaxed">
                      {item.explanation}
                    </p>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Honest Limitations */}
          {assessment.limitations.length > 0 && (
            <div className="pt-2">
              <h4 className="text-sm font-semibold text-[#0B1F3A] mb-1.5">
                Assessment Limitations &amp; Blind Spots
              </h4>
              <ul className="list-disc pl-4 space-y-1 text-sm text-slate-700">
                {assessment.limitations.map((lim, i) => (
                  <li key={i}>{lim}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
