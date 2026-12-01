import React, { useState } from 'react';
import { Check, Copy, ExternalLink, Info, Satellite } from 'lucide-react';
import { ISRO_SPACE_SOURCES } from '../data/isroSources';
import { DisasterAssessment, GeoLocationData } from '../types/assessment';

interface IsroIntelligenceHubProps {
  assessment: DisasterAssessment | null;
  geoLocation: GeoLocationData | null;
}

export const IsroIntelligenceHub: React.FC<IsroIntelligenceHubProps> = ({
  assessment,
  geoLocation,
}) => {
  const [copiedCoords, setCopiedCoords] = useState(false);

  const disasterContext = (assessment?.disasterType ?? '').toLowerCase();

  const handleCopyCoordinates = async () => {
    if (!geoLocation) return;
    const text = `${geoLocation.latitude.toFixed(6)}, ${geoLocation.longitude.toFixed(6)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedCoords(true);
      setTimeout(() => setCopiedCoords(false), 2000);
    } catch {
      // Clipboard API unavailable in restricted frame; ignore silently
    }
  };

  return (
    <section
      id="isro-hub"
      aria-label="ISRO Space Intelligence Hub"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
    >
      {/* Header */}
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 p-2 rounded-lg bg-[#0B1F3A] text-white shrink-0">
            <Satellite className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              ISRO Space Intelligence Hub
            </h2>
            <p className="text-sm text-slate-700 mt-0.5">
              Authoritative Indian Space Research Organisation portals for satellite inundation cross-checks, meteorological alerts, and disaster decision support.
            </p>
          </div>
        </div>

        {geoLocation && (
          <button
            type="button"
            onClick={handleCopyCoordinates}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            {copiedCoords ? (
              <Check className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            ) : (
              <Copy className="w-4 h-4 text-slate-700" aria-hidden="true" />
            )}
            <span className="tabular-nums">
              {copiedCoords
                ? 'Coordinates Copied'
                : `${geoLocation.latitude.toFixed(4)}, ${geoLocation.longitude.toFixed(4)}`}
            </span>
          </button>
        )}
      </div>

      {/* Explicit Transparency Notice */}
      <div className="px-5 py-3 bg-[#F6F8FB] border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 text-sm text-slate-700">
        <div className="flex items-center gap-2.5">
          <Info className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-[#0B1F3A]">
              Reference Directory Only (No Live ISRO API Feed Connected):
            </strong>{' '}
            Links below open official ISRO Bhuvan, MOSDAC, and NRSC/NDEM portals in a new tab for manual cross-verification. No live satellite API data is claimed or simulated here.
          </span>
        </div>
        {!geoLocation && (
          <span className="text-sm font-medium text-[#0B1F3A]">
            Tip: Upload a geotagged image in Analyse to copy coordinates here.
          </span>
        )}
      </div>

      {/* Source Cards Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        {ISRO_SPACE_SOURCES.map((source) => {
          const isContextMatch =
            disasterContext.length > 0 &&
            source.relevantDisasterKeywords.some((kw) => disasterContext.includes(kw));

          return (
            <article key={source.id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                  <span className="font-semibold text-[#0B1F3A]">{source.operator}</span>
                  <span aria-hidden="true">·</span>
                  <span>{source.integrationStatus}</span>
                </div>

                <h3 className="text-base font-semibold text-[#0B1F3A] leading-snug">
                  {source.name}
                </h3>

                {isContextMatch && assessment && (
                  <p className="text-sm font-semibold text-[#0F766E]">
                    Relevant to current observation: {assessment.disasterType}
                  </p>
                )}

                <p className="text-sm text-slate-700 leading-relaxed">
                  {source.disasterUseCase}
                </p>

                <div className="pt-1 text-sm text-slate-700 leading-relaxed">
                  <span className="font-semibold text-[#0B1F3A]">Sensors &amp; Products: </span>
                  {source.sensorsAndProducts}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 space-y-2.5">
                <div className="text-sm text-slate-700 tabular-nums">
                  Reference Timestamp: {source.catalogTimestamp}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <a
                    href={source.portalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg bg-[#0B1F3A] text-white hover:bg-[#13325C] transition-colors whitespace-nowrap shrink-0"
                  >
                    Open Portal
                    <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  </a>

                  {source.secondaryUrl && source.secondaryLabel && (
                    <a
                      href={source.secondaryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-sm font-semibold text-[#0F766E] hover:underline whitespace-nowrap shrink-0"
                    >
                      {source.secondaryLabel}
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
