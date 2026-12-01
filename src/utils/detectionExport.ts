import { DetectedObject } from '../types/assessment';
import { mapCategoryToObjectClass } from './georeference';

function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  // Protect spreadsheets from formula injection
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function hasRealDetectionLocation(det: DetectedObject): boolean {
  return (
    Boolean(det.location) &&
    det.location !== 'Location not provided' &&
    typeof det.location === 'object' &&
    det.location.source !== 'simulated-demo' &&
    Number.isFinite(det.location.latitude) &&
    Number.isFinite(det.location.longitude)
  );
}

export function buildDetectionsGeoJson(detections: DetectedObject[]): {
  jsonString: string;
  exportedCount: number;
  skippedCount: number;
} {
  const geotagged = detections.filter(hasRealDetectionLocation);

  const features = geotagged.map((det) => {
    const loc = det.location as Exclude<
      NonNullable<DetectedObject['location']>,
      'Location not provided'
    >;
    return {
      type: 'Feature',
      geometry: {
        type: 'Point',
        coordinates: [loc.longitude, loc.latitude],
      },
      properties: {
        id: det.id,
        label: det.label,
        objectClass: det.objectClass ?? mapCategoryToObjectClass(det.category),
        category: det.category,
        count: det.count,
        confidence: det.confidence,
        condition: det.condition,
        boundingBox: det.box2d ?? null,
        timestamp: det.timestamp ?? null,
        videoTimestampSec: det.videoTimestampSec ?? null,
        sourceFileName: det.sourceFileName ?? null,
        positioningSource: det.positioningSource ?? 'Unknown',
        positioningSourceNote:
          'Positioning source is user-declared. The app cannot verify which satellite system produced the coordinates.',
        operatorReview: det.operatorReview ?? 'Unreviewed',
        locationSource: loc.source,
        locationLabel: loc.label,
        notes: det.notes,
      },
    };
  });

  const collection = {
    type: 'FeatureCollection',
    features,
  };

  return {
    jsonString: JSON.stringify(collection, null, 2),
    exportedCount: features.length,
    skippedCount: detections.length - features.length,
  };
}

export function buildDetectionsCsv(detections: DetectedObject[]): string {
  const headers = [
    'id',
    'label',
    'object_class',
    'count',
    'confidence_pct',
    'operator_review',
    'bounding_box_0_1000',
    'timestamp',
    'source_file_name',
    'positioning_source',
    'latitude',
    'longitude',
    'location_status',
    'condition',
    'notes',
  ];

  const rows = detections.map((det) => {
    const objectClass = det.objectClass ?? mapCategoryToObjectClass(det.category);
    const boxText = det.box2d ? `[${det.box2d.join(', ')}]` : 'Not localized';
    const hasLoc =
      det.location &&
      det.location !== 'Location not provided' &&
      typeof det.location === 'object';

    const lat = hasLoc
      ? (det.location as { latitude: number }).latitude.toFixed(6)
      : 'Location not provided';
    const lon = hasLoc
      ? (det.location as { longitude: number }).longitude.toFixed(6)
      : 'Location not provided';
    const locStatus = hasLoc
      ? (det.location as { label: string }).label
      : 'Location not provided';

    return [
      det.id,
      det.label,
      objectClass,
      det.count,
      det.confidence,
      det.operatorReview ?? 'Unreviewed',
      boxText,
      det.timestamp ?? '',
      det.sourceFileName ?? '',
      det.positioningSource ?? 'Unknown',
      lat,
      lon,
      locStatus,
      det.condition,
      det.notes,
    ]
      .map(escapeCsvCell)
      .join(',');
  });

  return [headers.join(','), ...rows].join('\n');
}
