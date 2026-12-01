import React from 'react';
import { ArrowRight } from 'lucide-react';
import {
  DetectedObject,
  DisasterAssessment,
  FacilityRecord,
  GeoLocationData,
  NearestFacilityMatch,
} from '../types/assessment';
import { hasRealDetectionLocation } from '../utils/detectionExport';

interface AgenticPipelineViewProps {
  assessment: DisasterAssessment | null;
  detections: DetectedObject[];
  geoLocation: GeoLocationData | null;
  facilities: FacilityRecord[];
  nearestMatches: NearestFacilityMatch[];
  sourceFileName: string;
  videoFrameCount: number;
  isAnalyzing: boolean;
}

export const AgenticPipelineView: React.FC<AgenticPipelineViewProps> = ({
  assessment,
  detections,
  geoLocation,
  facilities,
  nearestMatches,
  sourceFileName,
  videoFrameCount,
  isAnalyzing,
}) => {
  const geotaggedCount = detections.filter(hasRealDetectionLocation).length;

  const steps = [
    {
      stepNum: '01',
      name: 'Detection Agent',
      status: isAnalyzing ? 'Running' : assessment ? 'Completed' : 'Awaiting Imagery',
      inputs:
        videoFrameCount > 0
          ? `${videoFrameCount} sampled video frames (${sourceFileName})`
          : `Imagery file: ${sourceFileName}`,
      outputs: assessment
        ? `${detections.length} detection groups (${detections.reduce((s, d) => s + d.count, 0)} objects)`
        : 'No detections yet',
      reasoning: assessment
        ? `Identified visible people, vehicles, buildings, and hazard regions using ${assessment.analysisSource === 'gemini-vision' ? 'Gemini Vision' : 'demonstration baseline'} without fabricating unseen items.`
        : 'Extracts localized bounding boxes and calibrated confidence ratings strictly from visible pixels.',
    },
    {
      stepNum: '02',
      name: 'Damage Assessment Agent',
      status: isAnalyzing ? 'Running' : assessment ? 'Completed' : 'Awaiting Detections',
      inputs: assessment
        ? `${detections.length} observations & scene visual evidence`
        : 'Detected objects & visual context',
      outputs: assessment
        ? `${assessment.overallSeverity} severity (${assessment.severityConfidence}% conf.) · ${assessment.infrastructureBreakdown.length} categories`
        : 'Pending severity assessment',
      reasoning: assessment
        ? assessment.severitySummary
        : 'Categorizes structural, roadway, vehicle, and utility impacts with explicit blind-spot disclosures.',
    },
    {
      stepNum: '03',
      name: 'Geospatial Context Agent',
      status: assessment ? 'Completed' : 'Standby',
      inputs: [
        geoLocation
          ? geoLocation.source === 'exif-gps'
            ? 'EXIF GNSS position (GPS / NavIC / other)'
            : 'Simulated Demo Coordinates'
          : 'No EXIF GNSS position (GPS / NavIC / other)',
        facilities.length > 0
          ? `${facilities.length} user-supplied facilities`
          : 'No facility data provided',
      ].join(' · '),
      outputs:
        geotaggedCount > 0
          ? `${geotaggedCount} approx. georeferenced detections · ${nearestMatches.length} nearest-facility matches`
          : 'Per-detection coordinates: Location not provided',
      reasoning:
        geotaggedCount > 0
          ? 'Projected bounding-box centers via top-down camera geometry (not survey-grade) and computed Haversine distances only to user-supplied facilities.'
          : 'Preserves "Location not provided" when drone camera geometry or EXIF GNSS position (GPS / NavIC / other) is absent; never invents coordinates or facilities.',
    },
    {
      stepNum: '04',
      name: 'Response Planning Agent',
      status: isAnalyzing ? 'Pending' : assessment ? 'Awaiting Human Review' : 'Standby',
      inputs: assessment
        ? `${assessment.overallSeverity} severity · ${detections.length} detections · ${nearestMatches.length} facility links`
        : 'Damage & spatial context',
      outputs: assessment
        ? `${assessment.recommendations.length} ranked recommendations (${assessment.recommendations.filter((r) => r.reviewStatus === 'Approved').length} approved)`
        : 'No recommendations yet',
      reasoning:
        'Ranks life-safety and critical infrastructure actions with explicit visual evidence links, requiring commander approval before field dispatch.',
    },
  ];

  return (
    <section
      id="pipeline"
      aria-label="Agentic assessment pipeline view"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0B1F3A]">
            Agentic Assessment Pipeline
          </h2>
          <p className="text-sm text-slate-700 mt-0.5">
            Transparent 4-stage workflow linking visual detection, damage evaluation, geospatial context, and human-reviewed response planning.
          </p>
        </div>
      </div>

      {!assessment && !isAnalyzing && (
        <div className="px-5 py-3 bg-[#F6F8FB] border-b border-slate-200 text-sm text-slate-700">
          Upload an image in Analyse to begin. Pipeline stages will populate automatically once analysis finishes.
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-slate-200">
        {steps.map((step, index) => (
          <div key={step.stepNum} className="p-5 flex flex-col justify-between gap-3">
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2 text-sm">
                <span className="tabular-nums font-bold text-[#0F766E]">
                  {step.stepNum}. {step.name}
                </span>
                {index < steps.length - 1 && (
                  <ArrowRight
                    className="hidden xl:block w-4 h-4 text-slate-700 shrink-0"
                    aria-hidden="true"
                  />
                )}
              </div>

              <div className="text-sm tabular-nums font-medium text-slate-700">
                State: {step.status}
              </div>

              <div className="space-y-1.5 text-sm">
                <div>
                  <span className="font-semibold text-[#0B1F3A]">Inputs: </span>
                  <span className="text-slate-700">{step.inputs}</span>
                </div>
                <div>
                  <span className="font-semibold text-[#0B1F3A]">Outputs: </span>
                  <span className="text-slate-700">{step.outputs}</span>
                </div>
              </div>
            </div>

            <p className="pt-2.5 border-t border-slate-100 text-sm text-slate-700 leading-relaxed">
              <strong className="font-semibold text-slate-800">Reasoning: </strong>
              {step.reasoning}
            </p>
          </div>
        ))}
      </div>
    </section>
  );
};
