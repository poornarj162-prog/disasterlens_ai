import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import {
  CheckCircle2,
  Compass,
  Crosshair,
  MapPin,
  MapPinOff,
  ShieldAlert,
} from 'lucide-react';
import {
  DetectedObject,
  FacilityRecord,
  GeoLocationData,
} from '../types/assessment';
import { hasRealDetectionLocation } from '../utils/detectionExport';

interface GeoLocationMapProps {
  geoLocation: GeoLocationData | null;
  georefDetections: DetectedObject[];
  facilities: FacilityRecord[];
  disasterType?: string;
}

export const GeoLocationMap: React.FC<GeoLocationMapProps> = ({
  geoLocation,
  georefDetections,
  facilities,
  disasterType,
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const tileLayerRef = useRef<L.TileLayer | null>(null);
  const [mapStyle, setMapStyle] = useState<'street' | 'topo'>('street');

  const geotaggedDetections = georefDetections.filter(hasRealDetectionLocation);
  const primaryCenter: [number, number] | null = geoLocation
    ? [geoLocation.latitude, geoLocation.longitude]
    : geotaggedDetections.length > 0
      ? [
          (geotaggedDetections[0].location as { latitude: number }).latitude,
          (geotaggedDetections[0].location as { longitude: number }).longitude,
        ]
      : facilities.length > 0
        ? [facilities[0].latitude, facilities[0].longitude]
        : null;

  const hasAnySpatialData = primaryCenter !== null;
  const isVerifiedGnss = geoLocation?.source === 'exif-gps';

  useEffect(() => {
    if (!hasAnySpatialData) {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        layerGroupRef.current = null;
        tileLayerRef.current = null;
      }
      return;
    }

    if (!mapContainerRef.current || mapInstanceRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: primaryCenter!,
      zoom: 15,
      zoomControl: true,
      scrollWheelZoom: false,
    });

    const layerGroup = L.layerGroup().addTo(map);
    mapInstanceRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapInstanceRef.current = null;
      layerGroupRef.current = null;
      tileLayerRef.current = null;
    };
  }, [hasAnySpatialData]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    if (!map || !hasAnySpatialData) return;

    if (tileLayerRef.current) {
      map.removeLayer(tileLayerRef.current);
    }

    const tileUrl =
      mapStyle === 'street'
        ? 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png'
        : 'https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png';

    const attribution =
      mapStyle === 'street'
        ? '&copy; OpenStreetMap contributors'
        : '&copy; OpenStreetMap contributors, SRTM | OpenTopoMap';

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution,
      maxZoom: 18,
    }).addTo(map);
  }, [mapStyle, hasAnySpatialData]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const group = layerGroupRef.current;
    if (!map || !group || !primaryCenter) return;

    group.clearLayers();

    if (geoLocation) {
      const { latitude, longitude, estimatedRadiusMeters, locationLabel } = geoLocation;
      const accentColor = isVerifiedGnss ? '#0F766E' : '#B45309';

      const circle = L.circle([latitude, longitude], {
        radius: estimatedRadiusMeters,
        color: accentColor,
        weight: 2,
        fillColor: accentColor,
        fillOpacity: 0.14,
        dashArray: isVerifiedGnss ? undefined : '6 6',
      });

      const markerIcon = L.divIcon({
        className: 'disasterlens-custom-marker',
        html: `<div style="width:18px;height:18px;border-radius:9999px;background:${accentColor};border:3px solid #ffffff;box-shadow:0 2px 6px rgba(11,31,58,0.4);"></div>`,
        iconSize: [18, 18],
        iconAnchor: [9, 9],
      });

      const popupRoot = document.createElement('div');
      popupRoot.style.fontFamily = 'Plus Jakarta Sans, sans-serif';
      popupRoot.style.fontSize = '12px';
      popupRoot.style.lineHeight = '1.45';
      popupRoot.style.minWidth = '200px';

      const titleEl = document.createElement('strong');
      titleEl.style.color = '#0B1F3A';
      titleEl.style.display = 'block';
      titleEl.textContent = isVerifiedGnss
        ? 'Verified EXIF GNSS position (GPS / NavIC / other)'
        : 'Simulated Demo Location';
      popupRoot.appendChild(titleEl);

      const labelEl = document.createElement('span');
      labelEl.style.display = 'block';
      labelEl.textContent = locationLabel;
      popupRoot.appendChild(labelEl);

      const coordsEl = document.createElement('span');
      coordsEl.style.display = 'block';
      coordsEl.style.color = '#475569';
      coordsEl.textContent = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;
      popupRoot.appendChild(coordsEl);

      if (disasterType) {
        const hazardEl = document.createElement('span');
        hazardEl.style.display = 'block';
        hazardEl.style.color = '#B45309';
        hazardEl.textContent = disasterType;
        popupRoot.appendChild(hazardEl);
      }

      const marker = L.marker([latitude, longitude], { icon: markerIcon });
      marker.bindPopup(popupRoot);

      circle.addTo(group);
      marker.addTo(group);
    }

    // Plot approximate detection positions from drone camera geometry
    geotaggedDetections.forEach((det) => {
      const loc = det.location as { latitude: number; longitude: number; label: string };
      const detIcon = L.divIcon({
        className: 'disasterlens-det-marker',
        html: '<div style="width:12px;height:12px;border-radius:9999px;background:#0B1F3A;border:2px solid #0F766E;"></div>',
        iconSize: [12, 12],
        iconAnchor: [6, 6],
      });
      const detPopup = document.createElement('div');
      detPopup.style.fontSize = '12px';
      detPopup.style.maxWidth = '220px';

      const detTitle = document.createElement('strong');
      detTitle.textContent = `${det.label} (${det.confidence}%)`;
      detTitle.style.display = 'block';
      detPopup.appendChild(detTitle);

      const detCoords = document.createElement('span');
      detCoords.style.display = 'block';
      detCoords.textContent = `${loc.latitude.toFixed(6)}, ${loc.longitude.toFixed(6)}`;
      detPopup.appendChild(detCoords);

      const detNote = document.createElement('span');
      detNote.style.color = '#B45309';
      detNote.style.fontSize = '11px';
      detNote.textContent = loc.label;
      detPopup.appendChild(detNote);

      L.marker([loc.latitude, loc.longitude], { icon: detIcon })
        .bindPopup(detPopup)
        .addTo(group);
    });

    // Plot user-supplied facilities
    facilities.forEach((fac) => {
      const facColor =
        fac.type === 'hospital'
          ? '#B91C1C'
          : fac.type === 'shelter'
            ? '#0F766E'
            : '#475569';
      const facIcon = L.divIcon({
        className: 'disasterlens-fac-marker',
        html: `<div style="width:14px;height:14px;border-radius:3px;background:${facColor};border:2px solid #ffffff;box-shadow:0 1px 4px rgba(0,0,0,0.35);"></div>`,
        iconSize: [14, 14],
        iconAnchor: [7, 7],
      });
      const facPopup = document.createElement('div');
      facPopup.style.fontSize = '12px';
      const facTitle = document.createElement('strong');
      facTitle.style.display = 'block';
      facTitle.textContent = `${fac.name} (${fac.type})`;
      facPopup.appendChild(facTitle);
      const facCoords = document.createElement('span');
      facCoords.textContent = `${fac.latitude.toFixed(5)}, ${fac.longitude.toFixed(5)}`;
      facPopup.appendChild(facCoords);

      L.marker([fac.latitude, fac.longitude], { icon: facIcon })
        .bindPopup(facPopup)
        .addTo(group);
    });

    map.setView(primaryCenter, 15, { animate: true });
  }, [geoLocation, geotaggedDetections, facilities, disasterType, isVerifiedGnss]);

  const handleRecenter = () => {
    if (!primaryCenter) return;
    mapInstanceRef.current?.setView(primaryCenter, 15, { animate: true });
  };

  return (
    <section
      id="geolocation"
      aria-label="Geolocation and interactive hazard map"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden flex flex-col h-full"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-[#0B1F3A]">
            Geolocation &amp; Spatial Context
          </h2>
          <p className="text-sm text-slate-700 mt-0.5 tabular-nums">
            {geoLocation
              ? `${geoLocation.latitude.toFixed(6)}, ${geoLocation.longitude.toFixed(6)}${
                  typeof geoLocation.altitudeMeters === 'number'
                    ? ` · Alt ${geoLocation.altitudeMeters}m`
                    : ''
                }`
              : primaryCenter
                ? `${primaryCenter[0].toFixed(6)}, ${primaryCenter[1].toFixed(6)} · Drone/Facility Context`
                : 'No GNSS position (GPS / NavIC / other) coordinates embedded in image'}
          </p>
        </div>

        {hasAnySpatialData && (
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setMapStyle('street')}
                className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${
                  mapStyle === 'street'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-700 hover:text-[#0B1F3A]'
                }`}
              >
                Street
              </button>
              <button
                type="button"
                onClick={() => setMapStyle('topo')}
                className={`px-3 py-1 text-sm font-semibold rounded-md transition-colors ${
                  mapStyle === 'topo'
                    ? 'bg-white text-[#0B1F3A] shadow-xs'
                    : 'text-slate-700 hover:text-[#0B1F3A]'
                }`}
              >
                Topo
              </button>
            </div>

            <button
              type="button"
              onClick={handleRecenter}
              aria-label="Recenter map on target coordinates"
              className="p-2 rounded-lg border border-slate-300 text-[#0B1F3A] hover:bg-slate-50 transition-colors"
            >
              <Crosshair className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>

      {/* Explicit Provenance Banner */}
      {geoLocation ? (
        <div
          className={`px-5 py-2.5 border-b text-sm flex items-center gap-2 ${
            isVerifiedGnss
              ? 'bg-teal-50 border-teal-200 text-teal-950'
              : 'bg-amber-50 border-amber-300 text-amber-950'
          }`}
        >
          {isVerifiedGnss ? (
            <CheckCircle2 className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
          ) : (
            <ShieldAlert className="w-4 h-4 text-[#B45309] shrink-0" aria-hidden="true" />
          )}
          <span>
            {isVerifiedGnss ? (
              <>
                <strong className="font-semibold text-[#0F766E]">
                  Verified EXIF GNSS position (GPS / NavIC / other):
                </strong>{' '}
                Extracted directly from uploaded image metadata.
              </>
            ) : (
              <>
                <strong className="font-semibold text-[#92400E]">
                  Simulated Demonstration Location:
                </strong>{' '}
                Displaying simulated reference coordinates ({geoLocation.locationLabel}).
              </>
            )}
          </span>
        </div>
      ) : (
        <div className="px-5 py-2.5 border-b bg-[#F6F8FB] border-slate-200 text-sm text-slate-700 flex items-center gap-2">
          <MapPinOff className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
          <span>
            <strong className="font-semibold text-[#0B1F3A]">
              Image EXIF GNSS position (GPS / NavIC / other) Unavailable:
            </strong>{' '}
            {geotaggedDetections.length > 0
              ? 'Showing approximate detection pins from user-entered Drone Metadata.'
              : 'No latitude/longitude tags found. Coordinates are never fabricated.'}
          </span>
        </div>
      )}

      {/* Map or Honest Unavailable State */}
      {hasAnySpatialData ? (
        <div className="relative flex-1 min-h-[360px] bg-slate-100">
          <div ref={mapContainerRef} className="w-full h-full min-h-[360px]" />
        </div>
      ) : (
        <div className="flex-1 min-h-[360px] bg-[#F6F8FB] flex flex-col items-center justify-center p-8 text-center">
          <div className="p-3 rounded-full bg-white border border-slate-200 mb-3 shadow-xs">
            <MapPinOff className="w-6 h-6 text-slate-700" aria-hidden="true" />
          </div>
          <h3 className="text-base font-semibold text-[#0B1F3A]">
            No Embedded Geolocation Available
          </h3>
          <p className="mt-1.5 text-sm text-slate-700 max-w-md leading-relaxed">
            This uploaded image does not contain EXIF GNSS position (GPS / NavIC / other) coordinates. Enter coordinates in the Drone Metadata panel on the Analyse tab or upload a geotagged JPEG to plot spatial markers.
          </p>
        </div>
      )}

      {/* Coordinates & Layer Legend Footer */}
      <div className="px-5 py-3 border-t border-slate-200 bg-[#F6F8FB] text-sm text-slate-700 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
          <span>
            {geoLocation
              ? geoLocation.locationLabel
              : geotaggedDetections.length > 0
                ? `${geotaggedDetections.length} approx. detection pins plotted`
                : 'Awaiting geotagged imagery or drone metadata'}
          </span>
        </div>
        <div className="flex items-center gap-2 tabular-nums text-slate-700">
          <Compass className="w-4 h-4 text-slate-700 shrink-0" aria-hidden="true" />
          <span>
            {geotaggedDetections.length} det. · {facilities.length} facilities
          </span>
        </div>
      </div>
    </section>
  );
};
