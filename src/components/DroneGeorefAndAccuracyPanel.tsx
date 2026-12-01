import React, { useMemo, useState } from 'react';
import { Calculator, Compass, Info, RotateCcw } from 'lucide-react';
import {
  DetectedObject,
  DroneMetadata,
  PositioningSource,
} from '../types/assessment';
import { hasRealDetectionLocation } from '../utils/detectionExport';
import {
  APPROXIMATE_GEOREF_LABEL,
  computeMeanErrorMeters,
  haversineDistanceMeters,
  parseDroneMetadata,
} from '../utils/georeference';

interface DroneGeorefAndAccuracyPanelProps {
  mode?: 'drone' | 'accuracy' | 'both';
  droneMetadata: DroneMetadata;
  onChangeDroneMetadata: (next: DroneMetadata) => void;
  onResetFromExif: () => void;
  detections: DetectedObject[];
  trueCoordInputs: Record<string, { lat: string; lon: string }>;
  onChangeTrueCoord: (detId: string, field: 'lat' | 'lon', value: string) => void;
  targetThresholdM?: string;
  onChangeTargetThresholdM?: (val: string) => void;
}

const POSITIONING_SOURCE_OPTIONS: PositioningSource[] = [
  'Unknown',
  'GPS',
  'NavIC',
  'Multi-constellation',
];

export const DroneGeorefAndAccuracyPanel: React.FC<
  DroneGeorefAndAccuracyPanelProps
> = ({
  mode = 'both',
  droneMetadata,
  onChangeDroneMetadata,
  onResetFromExif,
  detections,
  trueCoordInputs,
  onChangeTrueCoord,
  targetThresholdM: controlledThresholdM,
  onChangeTargetThresholdM,
}) => {
  const [internalTab, setInternalTab] = useState<'drone' | 'accuracy'>('drone');
  const [internalThresholdM, setInternalThresholdM] = useState<string>('');

  const targetThresholdM = controlledThresholdM ?? internalThresholdM;
  const setTargetThresholdM = (val: string) => {
    if (onChangeTargetThresholdM) {
      onChangeTargetThresholdM(val);
    } else {
      setInternalThresholdM(val);
    }
  };

  const activeView = mode === 'both' ? internalTab : mode;

  const parsedGeometry = useMemo(
    () => parseDroneMetadata(droneMetadata),
    [droneMetadata]
  );

  const geotaggedDetections = useMemo(
    () => detections.filter(hasRealDetectionLocation),
    [detections]
  );

  const accuracyRows = useMemo(() => {
    return geotaggedDetections.map((det) => {
      const loc = det.location as { latitude: number; longitude: number; label: string };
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

      const errorMeters = valid
        ? haversineDistanceMeters(loc.latitude, loc.longitude, tLat, tLon)
        : null;

      return {
        det,
        estLat: loc.latitude,
        estLon: loc.longitude,
        trueLat: input.lat,
        trueLon: input.lon,
        errorMeters,
      };
    });
  }, [geotaggedDetections, trueCoordInputs]);

  const validErrors = accuracyRows
    .map((r) => r.errorMeters)
    .filter((e): e is number => e !== null);
  const meanError = computeMeanErrorMeters(validErrors);
  const maxError = validErrors.length > 0 ? Math.max(...validErrors) : null;

  const thresholdNum = Number(targetThresholdM);
  const hasValidThreshold =
    targetThresholdM.trim() !== '' &&
    Number.isFinite(thresholdNum) &&
    thresholdNum > 0;
  const thresholdMet =
    hasValidThreshold && meanError !== null ? meanError <= thresholdNum : null;

  const updateField = (field: keyof DroneMetadata, value: string) => {
    onChangeDroneMetadata({
      ...droneMetadata,
      [field]: value,
    });
  };

  const selectedSource: PositioningSource = droneMetadata.positioningSource ?? 'Unknown';

  return (
    <section
      id={activeView === 'accuracy' ? 'accuracy-tools' : 'georef-tools'}
      aria-label={
        activeView === 'accuracy'
          ? 'Accuracy check tool'
          : 'Drone metadata and approximate georeferencing'
      }
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        {mode === 'both' ? (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setInternalTab('drone')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'drone'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:text-[#0B1F3A]'
              }`}
            >
              <Compass className="w-4 h-4" aria-hidden="true" />
              Drone Metadata &amp; Georeferencing
            </button>
            <button
              type="button"
              onClick={() => setInternalTab('accuracy')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                activeView === 'accuracy'
                  ? 'bg-[#0B1F3A] text-white'
                  : 'text-slate-700 hover:text-[#0B1F3A]'
              }`}
            >
              <Calculator className="w-4 h-4" aria-hidden="true" />
              Accuracy Check ({validErrors.length} checked)
            </button>
          </div>
        ) : activeView === 'drone' ? (
          <div className="flex items-center gap-2.5 min-w-0">
            <Compass className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              Drone Metadata &amp; Approximate Georeferencing
            </h2>
          </div>
        ) : (
          <div className="flex items-center gap-2.5 min-w-0">
            <Calculator className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#0B1F3A]">
              Accuracy Check Tool ({validErrors.length} checked)
            </h2>
          </div>
        )}

        {activeView === 'drone' && (
          <button
            type="button"
            onClick={onResetFromExif}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-sm font-semibold rounded-lg border border-slate-300 text-[#0B1F3A] hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-4 h-4" aria-hidden="true" />
            Prefill from Image EXIF
          </button>
        )}
      </div>

      {activeView === 'drone' ? (
        <div className="p-5 sm:p-6 space-y-5">
          <p className="text-sm text-slate-700 leading-relaxed">
            Optional top-down camera geometry estimator. Prefills GNSS position (GPS / NavIC / other), altitude, heading, focal length, and image dimensions from EXIF when present—missing values are left blank and never invented.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 sm:gap-5">
            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-lat"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Drone Latitude (°)
              </label>
              <input
                id="drone-lat"
                type="number"
                step="any"
                placeholder="e.g. 29.2794"
                value={droneMetadata.latitude}
                onChange={(e) => updateField('latitude', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-lon"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Drone Longitude (°)
              </label>
              <input
                id="drone-lon"
                type="number"
                step="any"
                placeholder="e.g. -94.8256"
                value={droneMetadata.longitude}
                onChange={(e) => updateField('longitude', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-alt"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Altitude AGL (m)
              </label>
              <input
                id="drone-alt"
                type="number"
                step="any"
                min="1"
                placeholder="e.g. 60"
                value={droneMetadata.altitudeMeters}
                onChange={(e) => updateField('altitudeMeters', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-heading"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Heading (° CW from N)
              </label>
              <input
                id="drone-heading"
                type="number"
                step="any"
                min="0"
                max="360"
                placeholder="0"
                value={droneMetadata.headingDegrees}
                onChange={(e) => updateField('headingDegrees', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-focal"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Focal Length (mm)
              </label>
              <input
                id="drone-focal"
                type="number"
                step="any"
                min="0.1"
                placeholder="e.g. 8.8"
                value={droneMetadata.focalLengthMm}
                onChange={(e) => updateField('focalLengthMm', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-sensor-width"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Sensor Width (mm)
              </label>
              <input
                id="drone-sensor-width"
                type="number"
                step="any"
                min="0.1"
                placeholder="e.g. 13.2"
                value={droneMetadata.sensorWidthMm}
                onChange={(e) => updateField('sensorWidthMm', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-img-width"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Image Width (px)
              </label>
              <input
                id="drone-img-width"
                type="number"
                step="1"
                min="1"
                placeholder="e.g. 1408"
                value={droneMetadata.imageWidthPx}
                onChange={(e) => updateField('imageWidthPx', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>

            <div className="space-y-1.5 min-w-0">
              <label
                htmlFor="drone-img-height"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Image Height (px)
              </label>
              <input
                id="drone-img-height"
                type="number"
                step="1"
                min="1"
                placeholder="e.g. 768"
                value={droneMetadata.imageHeightPx}
                onChange={(e) => updateField('imageHeightPx', e.target.value)}
                className="w-full px-3 py-2 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>
          </div>

          {/* Optional User-Declared Positioning Source */}
          <div className="p-4 sm:p-5 rounded-lg bg-[#F6F8FB] border border-slate-200 grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 space-y-1.5 min-w-0">
              <label
                htmlFor="positioning-source-select"
                className="block text-sm font-semibold text-[#0B1F3A] leading-snug"
              >
                Positioning source (as reported by the device)
              </label>
              <select
                id="positioning-source-select"
                value={selectedSource}
                onChange={(e) =>
                  onChangeDroneMetadata({
                    ...droneMetadata,
                    positioningSource: e.target.value as PositioningSource,
                  })
                }
                className="w-full px-3 py-2 text-sm font-medium border border-slate-300 rounded-lg bg-white text-[#0B1F3A]"
              >
                {POSITIONING_SOURCE_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-7 flex items-start gap-2.5 text-sm text-slate-700 leading-relaxed">
              <Info className="w-4 h-4 text-[#0F766E] shrink-0 mt-1" aria-hidden="true" />
              <span>
                Positioning source is user-declared. The app cannot verify which satellite system produced the coordinates.
              </span>
            </div>
          </div>

          <div
            className={`px-4 py-3 rounded-lg border text-sm leading-relaxed ${
              parsedGeometry
                ? 'bg-amber-50 border-amber-300 text-amber-950'
                : 'bg-[#F6F8FB] border-slate-200 text-slate-700'
            }`}
          >
            {parsedGeometry ? (
              <span>
                <strong className="font-semibold text-[#92400E]">Active Estimation Mode: </strong>
                {geotaggedDetections.length} localized detections estimated ·{' '}
                <span className="font-medium">{APPROXIMATE_GEOREF_LABEL}</span>.
              </span>
            ) : (
              <span>
                <strong className="font-semibold text-[#0B1F3A]">Location not provided: </strong>
                Enter complete drone coordinates, altitude, focal length, sensor width, and image dimensions above to estimate ground positions for localized detections.
              </span>
            )}
          </div>
        </div>
      ) : (
        <div className="p-5 sm:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <p className="text-sm text-slate-700 max-w-2xl leading-relaxed">
              Enter known ground-truth coordinates for localized detections to calculate Haversine positional error in metres. Results show exact measured values without assuming accuracy targets.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <label
                htmlFor="accuracy-threshold-input"
                className="text-sm font-medium text-slate-700"
              >
                Optional Target Threshold (m):
              </label>
              <input
                id="accuracy-threshold-input"
                type="number"
                min="0.1"
                step="any"
                placeholder="e.g. 15"
                value={targetThresholdM}
                onChange={(e) => setTargetThresholdM(e.target.value)}
                className="w-28 px-3 py-1.5 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-lg bg-white"
              />
            </div>
          </div>

          {accuracyRows.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-700 bg-[#F6F8FB] border border-slate-200 rounded-lg">
              Upload an image in Analyse to begin and enter Drone Metadata to generate approximate detection coordinates for accuracy checking.
            </div>
          ) : (
            <>
              <div className="border border-slate-200 rounded-lg overflow-x-auto">
                <table className="w-full text-left border-collapse text-sm">
                  <thead className="bg-slate-50 border-b border-slate-200 text-slate-700">
                    <tr>
                      <th className="py-2.5 px-3">Detection</th>
                      <th className="py-2.5 px-3">Estimated Lat, Lon</th>
                      <th className="py-2.5 px-3">True Latitude (°)</th>
                      <th className="py-2.5 px-3">True Longitude (°)</th>
                      <th className="py-2.5 px-3 text-right">Haversine Error</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {accuracyRows.map((row) => (
                      <tr key={row.det.id}>
                        <td className="py-2.5 px-3 font-medium text-[#0B1F3A]">
                          {row.det.label}
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-slate-700">
                          {row.estLat.toFixed(6)}, {row.estLon.toFixed(6)}
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            step="any"
                            aria-label={`True latitude for ${row.det.label}`}
                            placeholder="True lat"
                            value={row.trueLat}
                            onChange={(e) =>
                              onChangeTrueCoord(row.det.id, 'lat', e.target.value)
                            }
                            className="w-32 px-2.5 py-1.5 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-md bg-white"
                          />
                        </td>
                        <td className="py-2.5 px-3">
                          <input
                            type="number"
                            step="any"
                            aria-label={`True longitude for ${row.det.label}`}
                            placeholder="True lon"
                            value={row.trueLon}
                            onChange={(e) =>
                              onChangeTrueCoord(row.det.id, 'lon', e.target.value)
                            }
                            className="w-32 px-2.5 py-1.5 text-sm tabular-nums text-[#0B1F3A] border border-slate-300 rounded-md bg-white"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-right tabular-nums font-semibold text-[#0B1F3A]">
                          {row.errorMeters !== null
                            ? `${row.errorMeters.toFixed(2)} m`
                            : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div className="px-4 py-3 rounded-lg bg-[#F6F8FB] border border-slate-200 flex flex-wrap items-center justify-between gap-3 text-sm">
                <div className="tabular-nums text-[#0B1F3A]">
                  <strong>Mean Error: </strong>
                  {meanError !== null ? `${meanError.toFixed(2)} m` : 'Enter at least 1 pair'}
                  {maxError !== null && (
                    <span className="text-slate-700">
                      {' '}
                      · Max Error: {maxError.toFixed(2)} m · Checked: {validErrors.length}
                    </span>
                  )}
                </div>

                {thresholdMet !== null && (
                  <span
                    className={`font-semibold ${
                      thresholdMet ? 'text-[#0F766E]' : 'text-[#B91C1C]'
                    }`}
                  >
                    {thresholdMet
                      ? `Target <= ${thresholdNum}m MET (${meanError!.toFixed(2)}m)`
                      : `Target <= ${thresholdNum}m NOT MET (${meanError!.toFixed(2)}m)`}
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      )}
    </section>
  );
};
