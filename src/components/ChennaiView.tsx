import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  AlertTriangle,
  Building2,
  ExternalLink,
  Info,
  Loader2,
  MapPin,
  Phone,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  DetectedObject,
  DisasterAssessment,
  FacilityRecord,
  NearestFacilityMatch,
} from '../types/assessment';
import { hasRealDetectionLocation } from '../utils/detectionExport';
import { parseFacilitiesInput } from '../utils/facilityParser';

const CHENNAI_CENTER: [number, number] = [13.0827, 80.2707];

const CHENNAI_HELPLINES = [
  {
    number: '1913',
    title: 'Greater Chennai Corporation',
    detail: 'Municipal flood drainage, fallen trees, civic waterlogging, and relief assistance.',
  },
  {
    number: '1070',
    title: 'Tamil Nadu State Disaster Control Room',
    detail: '24x7 state-level EOC helpline for emergency coordination across Tamil Nadu.',
  },
  {
    number: '1077',
    title: 'District Collector Control Room',
    detail: 'Chennai district emergency operations center for local evacuation and relief shelters.',
  },
];

const CHENNAI_OFFICIAL_LINKS = [
  {
    name: 'Tamil Nadu State Disaster Management Authority (TNSDMA)',
    url: 'https://tnsdma.tn.gov.in/',
    description: 'State disaster preparedness advisories, SOPs, and official relief updates.',
  },
  {
    name: 'Greater Chennai Corporation (GCC)',
    url: 'https://chennaicorporation.gov.in/',
    description: 'Civic emergency bulletins, ward updates, and municipal relief resources.',
  },
  {
    name: 'India Meteorological Department (IMD Chennai)',
    url: 'https://mausam.imd.gov.in/chennai/',
    description: 'Regional radar, rainfall warnings, and coastal cyclone/monsoon forecasts.',
  },
];

interface ChennaiViewProps {
  facilities: FacilityRecord[];
  nearestMatches: NearestFacilityMatch[];
  georefDetections: DetectedObject[];
  assessment: DisasterAssessment | null;
  imageUrl: string;
  fileName: string;
  isAnalyzing: boolean;
  analysisError: string | null;
  onSetFacilities: (records: FacilityRecord[]) => void;
  onAnalyzeChennaiImage: (file: File) => void;
  onRetryAnalysis?: () => void;
  onOpenConsoleTab: () => void;
  onGoToReport?: () => void;
}

export const ChennaiView: React.FC<ChennaiViewProps> = ({
  facilities,
  nearestMatches,
  georefDetections,
  assessment,
  imageUrl,
  fileName,
  isAnalyzing,
  analysisError,
  onSetFacilities,
  onAnalyzeChennaiImage,
  onRetryAnalysis,
  onOpenConsoleTab,
  onGoToReport,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const facilityFileRef = useRef<HTMLInputElement>(null);

  const [showPasteBox, setShowPasteBox] = useState(false);
  const [rawInput, setRawInput] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);

  const geotaggedDetections = georefDetections.filter(hasRealDetectionLocation);

  useEffect(() => {
    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: CHENNAI_CENTER,
      zoom: 12,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 18,
    }).addTo(map);

    const group = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = group;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;

    group.clearLayers();

    // Chennai center reference marker
    const centerIcon = L.divIcon({
      className: 'chennai-center-marker',
      html: '<div style="width:16px;height:16px;border-radius:9999px;background:#0F766E;border:3px solid #ffffff;box-shadow:0 2px 6px rgba(11,31,58,0.4);"></div>',
      iconSize: [16, 16],
      iconAnchor: [8, 8],
    });
    const centerPopup = document.createElement('div');
    centerPopup.style.fontSize = '12px';
    const cTitle = document.createElement('strong');
    cTitle.textContent = 'Chennai Reference Center';
    cTitle.style.display = 'block';
    const cCoords = document.createElement('span');
    cCoords.textContent = '13.08270, 80.27070 (Map Center Only)';
    centerPopup.appendChild(cTitle);
    centerPopup.appendChild(cCoords);

    L.marker(CHENNAI_CENTER, { icon: centerIcon })
      .bindPopup(centerPopup)
      .addTo(group);

    // User-uploaded facilities
    facilities.forEach((fac) => {
      const facColor =
        fac.type === 'hospital'
          ? '#B91C1C'
          : fac.type === 'shelter'
            ? '#0F766E'
            : '#0B1F3A';

      const facIcon = L.divIcon({
        className: 'chennai-fac-marker',
        html: `<div style="width:14px;height:14px;border-radius:3px;background:${facColor};border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });

      const facPopup = document.createElement('div');
      facPopup.style.fontSize = '12px';
      const title = document.createElement('strong');
      title.style.display = 'block';
      title.textContent = `${fac.name} (${fac.type})`;
      const coords = document.createElement('span');
      coords.textContent = `${fac.latitude.toFixed(5)}, ${fac.longitude.toFixed(5)}`;
      facPopup.appendChild(title);
      facPopup.appendChild(coords);

      L.marker([fac.latitude, fac.longitude], { icon: facIcon })
        .bindPopup(facPopup)
        .addTo(group);
    });

    // Georeferenced detections
    geotaggedDetections.forEach((det) => {
      const loc = det.location as { latitude: number; longitude: number; label: string };
      const detIcon = L.divIcon({
        className: 'chennai-det-marker',
        html: '<div style="width:12px;height:12px;border-radius:9999px;background:#B45309;border:2px solid #ffffff;"></div>',
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });
      const detPopup = document.createElement('div');
      detPopup.style.fontSize = '12px';
      const title = document.createElement('strong');
      title.style.display = 'block';
      title.textContent = `${det.label} (${det.confidence}%)`;
      const coords = document.createElement('span');
      coords.textContent = `${loc.latitude.toFixed(5)}, ${loc.longitude.toFixed(5)}`;
      detPopup.appendChild(title);
      detPopup.appendChild(coords);

      L.marker([loc.latitude, loc.longitude], { icon: detIcon })
        .bindPopup(detPopup)
        .addTo(group);
    });
  }, [facilities, geotaggedDetections]);

  const handleFacilityFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const text = await file.text();
      onSetFacilities(parseFacilitiesInput(text));
      setShowPasteBox(false);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse GeoJSON/CSV file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyPaste = () => {
    setParseError(null);
    try {
      onSetFacilities(parseFacilitiesInput(rawInput));
      setShowPasteBox(false);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Invalid GeoJSON or CSV data.');
    }
  };

  const handleChennaiImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    onAnalyzeChennaiImage(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-1 max-w-3xl">
          <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A]">
            Chennai Regional Workspace
          </h1>
          <p className="text-sm text-slate-700">
            Map centered on Chennai (13.0827, 80.2707), regional emergency reference helplines, static flood context, official portal links, image analysis, and user-uploaded hospital/shelter data.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            ref={imageInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            onChange={handleChennaiImageSelect}
            className="hidden"
            aria-label="Analyse a Chennai image"
          />
          <button
            type="button"
            onClick={() => imageInputRef.current?.click()}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-50 transition-colors shadow-sm whitespace-nowrap shrink-0"
          >
            {isAnalyzing ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Upload className="w-4 h-4" aria-hidden="true" />
            )}
            {isAnalyzing ? 'Analysing image…' : 'Analyse a Chennai image'}
          </button>
          <button
            type="button"
            onClick={onOpenConsoleTab}
            className="px-3.5 py-2.5 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
          >
            Open Analyse Tab
          </button>
          {onGoToReport && assessment && !isAnalyzing && (
            <button
              type="button"
              onClick={onGoToReport}
              className="px-3.5 py-2.5 text-sm font-semibold rounded-lg border border-[#0F766E] bg-white text-[#0F766E] hover:bg-teal-50 transition-colors whitespace-nowrap shrink-0"
            >
              Go to Report
            </button>
          )}
        </div>
      </div>

      {analysisError && (
        <div
          role="alert"
          className="px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-900 flex flex-wrap items-center justify-between gap-3"
        >
          <span>
            <strong className="font-semibold">Analysis Error: </strong>
            {analysisError}
          </span>
          {onRetryAnalysis && (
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

      {/* Map + Flood Context Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Chennai Map */}
        <section
          aria-label="Chennai interactive map"
          className="lg:col-span-7 bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col"
        >
          <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Chennai Operations Map
              </h2>
              <p className="text-sm text-slate-700 tabular-nums mt-0.5">
                Centered on 13.0827, 80.2707 · {facilities.length} user facilities ·{' '}
                {geotaggedDetections.length} georeferenced detections
              </p>
            </div>
            <button
              type="button"
              onClick={() => mapInstanceRef.current?.setView(CHENNAI_CENTER, 12, { animate: true })}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 text-[#0B1F3A] hover:bg-slate-50"
            >
              <MapPin className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
              Recenter Chennai
            </button>
          </div>

          <div className="flex-1 min-h-[320px] bg-slate-100">
            <div ref={mapContainerRef} className="w-full h-full min-h-[320px]" />
          </div>
        </section>

        {/* Chennai Flood Context + Outbound Official Links */}
        <div className="lg:col-span-5 flex flex-col gap-6">
          {/* Static Chennai Flood Context Card */}
          <section
            aria-label="Chennai flood context"
            className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-3"
          >
            <div className="flex items-start justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Chennai flood context
              </h2>
              <span className="inline-flex items-center gap-1 text-sm font-semibold text-[#92400E]">
                <Info className="w-4 h-4 shrink-0" aria-hidden="true" />
                Static Background
              </span>
            </div>

            <div className="px-3 py-2 rounded-lg bg-amber-50 border border-amber-300 text-sm font-medium text-amber-950">
              General reference, not live data, not an official risk map.
            </div>

            <p className="text-sm text-slate-700 leading-relaxed">
              Chennai has had major flood events (for example 2015 and 2023). Areas near the Adyar river, Cooum river, Buckingham Canal, and Pallikaranai marsh are commonly discussed as flood-prone during intense northeast monsoon rainfall.
            </p>
            <p className="text-sm text-slate-700 leading-relaxed">
              This card provides general historical context only—it does not display live water levels, ward risk zones, or official evacuation orders.
            </p>
          </section>

          {/* Official Outbound Reference Links */}
          <section
            aria-label="Chennai official disaster portals"
            className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Official Reference Portals
              </h2>
              <span className="text-sm font-medium text-slate-700">
                External reference links. Not affiliated.
              </span>
            </div>

            <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
              {CHENNAI_OFFICIAL_LINKS.map((link) => (
                <a
                  key={link.url}
                  href={link.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-3.5 flex items-start justify-between gap-3 hover:bg-slate-50 transition-colors"
                >
                  <div>
                    <div className="text-sm font-semibold text-[#0B1F3A]">
                      {link.name}
                    </div>
                    <p className="text-sm text-slate-700 mt-0.5">{link.description}</p>
                  </div>
                  <ExternalLink
                    className="w-4 h-4 text-[#0F766E] shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                </a>
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* Chennai Helplines */}
      <section
        aria-label="Chennai emergency helplines"
        className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 space-y-4"
      >
        <div>
          <h2 className="text-base font-semibold text-[#0B1F3A]">
            Chennai Emergency Helplines
          </h2>
          <p className="text-sm text-slate-700 mt-0.5">
            Numbers are for reference. Verify on official government sites before relying on them. This app does not place calls or alerts.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {CHENNAI_HELPLINES.map((h) => (
            <div
              key={h.number}
              className="border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3 bg-[#F6F8FB]"
            >
              <div>
                <div className="text-xl font-bold text-[#0B1F3A] tabular-nums">
                  {h.number}
                </div>
                <div className="text-sm font-semibold text-[#0B1F3A] mt-0.5">
                  {h.title}
                </div>
                <p className="text-sm text-slate-700 mt-1 leading-relaxed">
                  {h.detail}
                </p>
              </div>
              <a
                href={`tel:${h.number}`}
                aria-label={`Tap to call ${h.title} at ${h.number}`}
                className="inline-flex items-center justify-center gap-2 px-3 py-2.5 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] transition-colors"
              >
                <Phone className="w-4 h-4" aria-hidden="true" />
                Tap to Call {h.number}
              </a>
            </div>
          ))}
        </div>
      </section>

      {/* Chennai Hospitals & Shelters Upload (User-Supplied Only) */}
      <section
        aria-label="Chennai user-supplied hospitals and shelters"
        className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
      >
        <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="p-2 rounded-lg bg-slate-100 text-[#0B1F3A] shrink-0">
              <Building2 className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold text-[#0B1F3A]">
                Chennai Hospitals &amp; Shelters (User-Uploaded Only)
              </h2>
              <p className="text-sm text-slate-700 mt-0.5">
                Upload your own GeoJSON or CSV of Chennai hospitals, relief shelters, or roads to plot on the map and compute nearest-facility distances. Never invented automatically.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              ref={facilityFileRef}
              type="file"
              accept=".geojson,.json,.csv,application/geo+json,application/json,text/csv"
              onChange={handleFacilityFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => facilityFileRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50"
            >
              <Upload className="w-4 h-4" aria-hidden="true" />
              Upload Chennai GeoJSON / CSV
            </button>
            <button
              type="button"
              onClick={() => setShowPasteBox((v) => !v)}
              className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 text-[#0B1F3A] hover:bg-slate-50"
            >
              {showPasteBox ? 'Hide Paste Box' : 'Paste CSV / GeoJSON'}
            </button>
            {facilities.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  onSetFacilities([]);
                  setParseError(null);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-sm font-medium rounded-lg text-red-700 hover:bg-red-50"
              >
                <Trash2 className="w-4 h-4" aria-hidden="true" />
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="p-5 space-y-4">
          {parseError && (
            <div
              role="alert"
              className="px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-900"
            >
              {parseError}
            </div>
          )}

          {showPasteBox && (
            <div className="p-4 bg-[#F6F8FB] border border-slate-200 rounded-lg space-y-3">
              <label className="block text-sm font-medium text-[#0B1F3A]">
                Paste GeoJSON FeatureCollection or CSV (name,type,latitude,longitude):
              </label>
              <textarea
                rows={4}
                value={rawInput}
                onChange={(e) => setRawInput(e.target.value)}
                placeholder={`name,type,latitude,longitude\nGovernment General Hospital,hospital,13.0815,80.2772\nRelief Shelter Zone 4,shelter,13.0650,80.2450`}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#0B1F3A]"
              />
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={handleApplyPaste}
                  className="px-3.5 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59]"
                >
                  Load Facilities
                </button>
              </div>
            </div>
          )}

          {facilities.length === 0 ? (
            <div className="px-4 py-5 rounded-lg bg-[#F6F8FB] border border-slate-200 text-sm text-slate-700 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
              <span>
                <strong className="font-semibold text-[#0B1F3A]">No facility data provided.</strong>{' '}
                Upload your own GeoJSON or CSV above to plot Chennai hospitals or shelters on the map.
              </span>
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <tr>
                      <th className="py-2 px-3">Facility Name</th>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3 text-right">Coordinates</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {facilities.map((fac) => (
                      <tr key={fac.id}>
                        <td className="py-2 px-3 font-medium text-[#0B1F3A]">{fac.name}</td>
                        <td className="py-2 px-3 capitalize text-slate-700">{fac.type}</td>
                        <td className="py-2 px-3 text-right tabular-nums text-slate-700">
                          {fac.latitude.toFixed(5)}, {fac.longitude.toFixed(5)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="border border-slate-200 rounded-lg p-4 bg-[#F6F8FB] text-sm space-y-2">
                <div className="font-semibold text-[#0B1F3A]">
                  Nearest Facility Matches ({nearestMatches.length})
                </div>
                {nearestMatches.length === 0 ? (
                  <p className="text-slate-700">
                    Analyse an image and provide GNSS / drone coordinates in the Analyse tab to compute nearest-facility distances.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {nearestMatches.map((m) => (
                      <li key={m.detectionId} className="flex items-center justify-between gap-2">
                        <span className="text-slate-700">
                          {m.detectionLabel} → <strong>{m.facility.name}</strong>
                        </span>
                        <span className="tabular-nums font-semibold text-[#0B1F3A]">
                          {m.distanceMeters} m
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Current Analyzed Image Preview (if user runs "Analyse a Chennai image") */}
      {assessment ? (
        <section
          aria-label="Active Chennai imagery summary"
          className="bg-white border border-slate-200 rounded-xl shadow-sm p-5 grid grid-cols-1 md:grid-cols-12 gap-5 items-center"
        >
          <div className="md:col-span-4">
            <img
              src={imageUrl}
              alt={`Analyzed imagery: ${fileName}`}
              referrerPolicy="no-referrer"
              className="w-full h-40 object-cover rounded-lg border border-slate-200"
            />
          </div>
          <div className="md:col-span-8 space-y-2">
            <div className="text-sm font-medium text-slate-700">
              Active Assessment · {fileName} ·{' '}
              {assessment.analysisSource === 'gemini-vision'
                ? 'Live Gemini Vision'
                : 'Demonstration Baseline'}
            </div>
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              {assessment.disasterType} — Severity: {assessment.overallSeverity} ({assessment.severityConfidence}%)
            </h2>
            <p className="text-sm text-slate-700 leading-relaxed">
              {assessment.severitySummary}
            </p>
          </div>
        </section>
      ) : (
        <section
          aria-label="Chennai imagery empty state"
          className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 text-center text-sm text-slate-700"
        >
          No active assessment loaded. Click <strong>Analyse a Chennai image</strong> above or upload an image in <strong>Analyse</strong> to begin.
        </section>
      )}
    </div>
  );
};
