import {
  DetectedObject,
  FacilityRecord,
  NearestFacilityMatch,
} from '../types/assessment';
import { hasRealDetectionLocation } from './detectionExport';
import { haversineDistanceMeters } from './georeference';

function normalizeFacilityType(raw: unknown): FacilityRecord['type'] {
  const str = String(raw ?? '').toLowerCase();
  if (str.includes('hosp') || str.includes('med') || str.includes('clinic')) {
    return 'hospital';
  }
  if (str.includes('shelt') || str.includes('relief') || str.includes('camp')) {
    return 'shelter';
  }
  if (str.includes('road') || str.includes('hwy') || str.includes('bridge') || str.includes('route')) {
    return 'road';
  }
  return 'other';
}

function extractGeometryPoint(geometry: unknown): [number, number] | null {
  if (!geometry || typeof geometry !== 'object') return null;
  const g = geometry as { type?: unknown; coordinates?: unknown };
  if (g.type === 'Point' && Array.isArray(g.coordinates) && g.coordinates.length >= 2) {
    const lon = Number(g.coordinates[0]);
    const lat = Number(g.coordinates[1]);
    if (Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
  }
  if (g.type === 'LineString' && Array.isArray(g.coordinates) && g.coordinates.length > 0) {
    const mid = g.coordinates[Math.floor(g.coordinates.length / 2)];
    if (Array.isArray(mid) && mid.length >= 2) {
      const lon = Number(mid[0]);
      const lat = Number(mid[1]);
      if (Number.isFinite(lat) && Number.isFinite(lon)) return [lat, lon];
    }
  }
  if (g.type === 'Polygon' && Array.isArray(g.coordinates) && Array.isArray(g.coordinates[0])) {
    const ring = g.coordinates[0] as unknown[];
    if (ring.length > 0) {
      let sumLat = 0;
      let sumLon = 0;
      let count = 0;
      for (const pt of ring) {
        if (Array.isArray(pt) && pt.length >= 2) {
          const lon = Number(pt[0]);
          const lat = Number(pt[1]);
          if (Number.isFinite(lat) && Number.isFinite(lon)) {
            sumLat += lat;
            sumLon += lon;
            count += 1;
          }
        }
      }
      if (count > 0) return [sumLat / count, sumLon / count];
    }
  }
  return null;
}

function parseCsvLine(line: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === ',' && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

export function parseFacilitiesInput(rawText: string): FacilityRecord[] {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error('Facility input is empty.');
  }

  // Try GeoJSON first if JSON-like
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(trimmed);
    } catch {
      throw new Error('Invalid JSON/GeoJSON syntax in facility input.');
    }

    const features: unknown[] = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { features?: unknown }).features)
        ? (parsed as { features: unknown[] }).features
        : parsed && typeof parsed === 'object' && (parsed as { type?: unknown }).type === 'Feature'
          ? [parsed]
          : [];

    const records: FacilityRecord[] = [];
    features.forEach((feat, idx) => {
      if (!feat || typeof feat !== 'object') return;
      const f = feat as { geometry?: unknown; properties?: Record<string, unknown> };
      const pt = extractGeometryPoint(f.geometry);
      if (!pt) return;
      const [latitude, longitude] = pt;
      if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return;

      const props = f.properties ?? {};
      const name = String(props.name ?? props.title ?? props.label ?? `Facility ${idx + 1}`);
      const type = normalizeFacilityType(props.type ?? props.category ?? props.amenity ?? props.highway);
      const notes = props.notes ? String(props.notes) : undefined;

      records.push({
        id: `fac-${idx + 1}`,
        name,
        type,
        latitude,
        longitude,
        notes,
      });
    });

    if (records.length === 0) {
      throw new Error('No valid GeoJSON features with coordinates were found.');
    }
    return records;
  }

  // Parse CSV: supports headers (name,type,latitude,longitude) or positional columns
  const lines = trimmed
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length === 0) {
    throw new Error('No facility rows found.');
  }

  const firstCols = parseCsvLine(lines[0]).map((c) => c.toLowerCase());
  const hasHeader =
    firstCols.some((c) => c.includes('lat')) &&
    firstCols.some((c) => c.includes('lon') || c.includes('lng'));

  const nameIdx = hasHeader
    ? Math.max(0, firstCols.findIndex((c) => c.includes('name') || c.includes('title')))
    : 0;
  const typeIdx = hasHeader
    ? firstCols.findIndex((c) => c.includes('type') || c.includes('category'))
    : 1;
  const latIdx = hasHeader
    ? firstCols.findIndex((c) => c.includes('lat'))
    : 2;
  const lonIdx = hasHeader
    ? firstCols.findIndex((c) => c.includes('lon') || c.includes('lng'))
    : 3;

  const dataLines = hasHeader ? lines.slice(1) : lines;
  const records: FacilityRecord[] = [];

  dataLines.forEach((line, idx) => {
    const cols = parseCsvLine(line);
    if (cols.length < 3) return;
    const lat = Number(cols[latIdx]);
    const lon = Number(cols[lonIdx]);
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) return;
    if (Math.abs(lat) > 90 || Math.abs(lon) > 180) return;

    records.push({
      id: `fac-csv-${idx + 1}`,
      name: cols[nameIdx] || `Facility ${idx + 1}`,
      type: typeIdx >= 0 ? normalizeFacilityType(cols[typeIdx]) : 'other',
      latitude: lat,
      longitude: lon,
    });
  });

  if (records.length === 0) {
    throw new Error(
      'Could not parse any facility coordinates from CSV. Expected columns: name,type,latitude,longitude.'
    );
  }

  return records;
}

export function findNearestFacilities(
  detections: DetectedObject[],
  facilities: FacilityRecord[]
): NearestFacilityMatch[] {
  if (facilities.length === 0) return [];

  const matches: NearestFacilityMatch[] = [];

  for (const det of detections) {
    if (!hasRealDetectionLocation(det)) continue;
    const loc = det.location as { latitude: number; longitude: number };

    let bestFacility: FacilityRecord | null = null;
    let bestDist = Infinity;

    for (const fac of facilities) {
      const dist = haversineDistanceMeters(
        loc.latitude,
        loc.longitude,
        fac.latitude,
        fac.longitude
      );
      if (dist < bestDist) {
        bestDist = dist;
        bestFacility = fac;
      }
    }

    if (bestFacility) {
      matches.push({
        detectionId: det.id,
        detectionLabel: det.label,
        facility: bestFacility,
        distanceMeters: Math.round(bestDist),
      });
    }
  }

  return matches;
}
