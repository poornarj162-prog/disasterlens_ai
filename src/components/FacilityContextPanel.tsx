import React, { useRef, useState } from 'react';
import { Building2, Trash2, Upload } from 'lucide-react';
import { FacilityRecord, NearestFacilityMatch } from '../types/assessment';
import { parseFacilitiesInput } from '../utils/facilityParser';

interface FacilityContextPanelProps {
  facilities: FacilityRecord[];
  nearestMatches: NearestFacilityMatch[];
  onSetFacilities: (records: FacilityRecord[]) => void;
}

export const FacilityContextPanel: React.FC<FacilityContextPanelProps> = ({
  facilities,
  nearestMatches,
  onSetFacilities,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [rawInput, setRawInput] = useState('');
  const [parseError, setParseError] = useState<string | null>(null);
  const [showPasteBox, setShowPasteBox] = useState(false);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      const text = await file.text();
      const parsed = parseFacilitiesInput(text);
      onSetFacilities(parsed);
      setShowPasteBox(false);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Failed to parse facility file.');
    } finally {
      e.target.value = '';
    }
  };

  const handleApplyPaste = () => {
    setParseError(null);
    try {
      const parsed = parseFacilitiesInput(rawInput);
      onSetFacilities(parsed);
      setShowPasteBox(false);
    } catch (err: unknown) {
      setParseError(err instanceof Error ? err.message : 'Invalid GeoJSON or CSV input.');
    }
  };

  return (
    <section
      id="facility-context"
      aria-label="User-provided geospatial facility context"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 p-2 rounded-lg bg-slate-100 text-[#0B1F3A] shrink-0">
            <Building2 className="w-4 h-4" aria-hidden="true" />
          </div>
          <div>
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              Geospatial Facility Context (User-Supplied Only)
            </h2>
            <p className="text-sm text-slate-700 mt-0.5">
              Import your own GeoJSON or CSV of hospitals, shelters, and roads to compute nearest-facility distances for georeferenced detections.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept=".geojson,.json,.csv,application/geo+json,application/json,text/csv"
            onChange={handleFileUpload}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-slate-300 bg-white text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <Upload className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
            Import GeoJSON / CSV
          </button>
          <button
            type="button"
            onClick={() => setShowPasteBox((v) => !v)}
            className="px-3 py-2 text-sm font-medium rounded-lg border border-slate-300 text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            {showPasteBox ? 'Hide Paste Box' : 'Paste Coordinates'}
          </button>
          {facilities.length > 0 && (
            <button
              type="button"
              onClick={() => {
                onSetFacilities([]);
                setParseError(null);
              }}
              className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium rounded-lg text-red-700 hover:bg-red-50 whitespace-nowrap shrink-0"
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
              placeholder={`name,type,latitude,longitude\nDistrict Hospital,hospital,29.2810,-94.8200\nNorth Relief Shelter,shelter,29.2850,-94.8310`}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white text-[#0B1F3A]"
            />
            <div className="flex justify-end gap-2">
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
          <div className="px-4 py-5 rounded-lg bg-[#F6F8FB] border border-slate-200 text-center text-sm text-slate-700">
            <strong className="font-semibold text-[#0B1F3A]">No facility data provided.</strong>{' '}
            Hospitals, shelters, and roads are never fabricated. Import your own GeoJSON or CSV above to compute nearest-facility proximity.
          </div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-2">
                Loaded User Facilities ({facilities.length})
              </h3>
              <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-56 overflow-y-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <tr>
                      <th className="py-2 px-3">Name</th>
                      <th className="py-2 px-3">Type</th>
                      <th className="py-2 px-3 text-right">Coordinates</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {facilities.map((fac) => (
                      <tr key={fac.id}>
                        <td className="py-2 px-3 font-medium text-[#0B1F3A]">{fac.name}</td>
                        <td className="py-2 px-3 text-slate-700 capitalize">{fac.type}</td>
                        <td className="py-2 px-3 text-right tabular-nums text-slate-700">
                          {fac.latitude.toFixed(5)}, {fac.longitude.toFixed(5)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            <div>
              <h3 className="text-sm font-semibold text-slate-700 mb-2">
                Nearest Facility per Georeferenced Detection ({nearestMatches.length})
              </h3>
              {nearestMatches.length === 0 ? (
                <div className="p-4 rounded-lg bg-[#F6F8FB] border border-slate-200 text-sm text-slate-700">
                  Facilities loaded, but detections currently lack coordinates (Location not provided). Provide Drone Metadata to compute nearest-facility distances.
                </div>
              ) : (
                <div className="border border-slate-200 rounded-lg overflow-x-auto max-h-56 overflow-y-auto">
                  <table className="w-full text-left border-collapse text-sm">
                    <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                      <tr>
                        <th className="py-2 px-3">Detection</th>
                        <th className="py-2 px-3">Nearest Facility</th>
                        <th className="py-2 px-3 text-right">Distance</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {nearestMatches.map((m) => (
                        <tr key={m.detectionId}>
                          <td className="py-2 px-3 font-medium text-[#0B1F3A]">
                            {m.detectionLabel}
                          </td>
                          <td className="py-2 px-3 text-slate-700">
                            {m.facility.name} ({m.facility.type})
                          </td>
                          <td className="py-2 px-3 text-right tabular-nums font-semibold text-[#0B1F3A]">
                            {m.distanceMeters >= 1000
                              ? `${(m.distanceMeters / 1000).toFixed(2)} km`
                              : `${m.distanceMeters} m`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
