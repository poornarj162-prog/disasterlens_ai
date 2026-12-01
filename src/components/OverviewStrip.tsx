import React from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  HelpCircle,
  Info,
  Layers,
  ShieldAlert,
} from 'lucide-react';
import { DisasterAssessment, GeoLocationData } from '../types/assessment';

interface OverviewStripProps {
  assessment: DisasterAssessment | null;
  geoLocation: GeoLocationData | null;
  isAnalyzing: boolean;
}

function getSeverityMeta(severity: string): {
  textColor: string;
  icon: React.ReactNode;
} {
  switch (severity) {
    case 'Critical':
      return {
        textColor: 'text-[#B91C1C]',
        icon: <AlertOctagon className="w-5 h-5 text-[#B91C1C] shrink-0" aria-hidden="true" />,
      };
    case 'Severe':
      return {
        textColor: 'text-[#B45309]',
        icon: <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" aria-hidden="true" />,
      };
    case 'Moderate':
      return {
        textColor: 'text-[#B45309]',
        icon: <Info className="w-5 h-5 text-[#B45309] shrink-0" aria-hidden="true" />,
      };
    case 'Minor':
    case 'Minimal':
      return {
        textColor: 'text-[#0F766E]',
        icon: <CheckCircle2 className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />,
      };
    default:
      return {
        textColor: 'text-slate-700',
        icon: <HelpCircle className="w-5 h-5 text-slate-600 shrink-0" aria-hidden="true" />,
      };
  }
}

export const OverviewStrip: React.FC<OverviewStripProps> = ({
  assessment,
  geoLocation,
  isAnalyzing,
}) => {
  const totalObjects =
    assessment?.detectedObjects.reduce((sum, item) => sum + item.count, 0) ?? 0;
  const peopleCount =
    assessment?.detectedObjects
      .filter((o) => o.category === 'Person')
      .reduce((sum, o) => sum + o.count, 0) ?? 0;
  const vehicleCount =
    assessment?.detectedObjects
      .filter((o) => o.category === 'Vehicle')
      .reduce((sum, o) => sum + o.count, 0) ?? 0;

  const approvedCount =
    assessment?.recommendations.filter((r) => r.reviewStatus === 'Approved').length ?? 0;
  const totalRecs = assessment?.recommendations.length ?? 0;

  const gnssText = geoLocation
    ? geoLocation.source === 'exif-gps'
      ? `EXIF GNSS position (GPS / NavIC / other) ${geoLocation.latitude.toFixed(4)}, ${geoLocation.longitude.toFixed(4)}`
      : `Simulated (${geoLocation.latitude.toFixed(3)}, ${geoLocation.longitude.toFixed(3)})`
    : 'No EXIF GNSS position (GPS / NavIC / other) in uploaded image';

  const severityMeta = assessment ? getSeverityMeta(assessment.overallSeverity) : null;

  return (
    <section
      id="overview"
      aria-label="Disaster assessment overview"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {/* Card 1: Affected Footprint */}
        <div className="p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
            <span>Affected Footprint</span>
            <Layers className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
          </div>
          {isAnalyzing ? (
            <div className="mt-3 space-y-2">
              <div className="h-7 w-28 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-44 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : assessment ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#0B1F3A] tabular-nums">
                  {assessment.estimatedAffectedPercent !== null
                    ? `${assessment.estimatedAffectedPercent}%`
                    : 'Observed'}
                </span>
                <span className="text-sm text-slate-700">visible scene impacted</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-700 line-clamp-2">
                {assessment.disasterType}
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate-700">Upload an image in Analyse to begin.</p>
          )}
        </div>

        {/* Card 2: Detected Objects */}
        <div className="p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
            <span>Detected Objects</span>
            <CheckCircle2 className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
          </div>
          {isAnalyzing ? (
            <div className="mt-3 space-y-2">
              <div className="h-7 w-20 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-40 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : assessment ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#0B1F3A] tabular-nums">
                  {totalObjects}
                </span>
                <span className="text-sm text-slate-700">
                  across {assessment.detectedObjects.length} groups
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-700 tabular-nums">
                {peopleCount} people · {vehicleCount} vehicles
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate-700">Upload an image in Analyse to detect objects.</p>
          )}
        </div>

        {/* Card 3: Damage Severity (Icon + Text Label + Color) */}
        <div className="p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
            <span>Damage Severity</span>
            <AlertTriangle className="w-4 h-4 text-[#B45309]" aria-hidden="true" />
          </div>
          {isAnalyzing ? (
            <div className="mt-3 space-y-2">
              <div className="h-7 w-24 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-36 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : assessment && severityMeta ? (
            <>
              <div className="mt-2 flex items-center gap-2">
                {severityMeta.icon}
                <span className={`text-2xl font-bold ${severityMeta.textColor}`}>
                  {assessment.overallSeverity}
                </span>
                <span className="text-sm text-slate-700 tabular-nums">
                  ({assessment.severityConfidence}%)
                </span>
              </div>
              <p className="mt-1.5 text-sm text-slate-700 line-clamp-2">{gnssText}</p>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate-700">No severity rating yet.</p>
          )}
        </div>

        {/* Card 4: Response Plan & Human Review */}
        <div className="p-5">
          <div className="flex items-center justify-between text-sm font-semibold text-slate-700">
            <span>Response Recommendations</span>
            <ShieldAlert className="w-4 h-4 text-[#0B1F3A]" aria-hidden="true" />
          </div>
          {isAnalyzing ? (
            <div className="mt-3 space-y-2">
              <div className="h-7 w-24 bg-slate-100 rounded animate-pulse" />
              <div className="h-4 w-44 bg-slate-100 rounded animate-pulse" />
            </div>
          ) : assessment ? (
            <>
              <div className="mt-2 flex items-baseline gap-2">
                <span className="text-2xl font-bold text-[#0B1F3A] tabular-nums">
                  {totalRecs}
                </span>
                <span className="text-sm text-slate-700">prioritised actions</span>
              </div>
              <p className="mt-1.5 text-sm text-slate-700 tabular-nums">
                {approvedCount} of {totalRecs} commander-approved
              </p>
            </>
          ) : (
            <p className="mt-3 text-sm text-slate-700">Recommendations appear after analysis.</p>
          )}
        </div>
      </div>
    </section>
  );
};
