import {
  DetectedObject,
  DetectionLocation,
  DroneMetadata,
  ExportObjectClass,
  ObjectCategory,
} from '../types/assessment';

const EARTH_RADIUS_WGS84_M = 6378137;
const EARTH_RADIUS_MEAN_M = 6371000;

export const APPROXIMATE_GEOREF_LABEL =
  'Approximate estimate, assumes camera pointing straight down, not survey-grade';

export function mapCategoryToObjectClass(category: ObjectCategory): ExportObjectClass {
  switch (category) {
    case 'Person':
      return 'person';
    case 'Vehicle':
      return 'vehicle';
    case 'Building':
      return 'building';
    case 'Flood Region':
    case 'Infrastructure':
    case 'Debris / Hazard':
    default:
      return 'affected area';
  }
}

export interface ParsedDroneGeometry {
  latitude: number;
  longitude: number;
  altitudeMeters: number;
  headingDegrees: number;
  focalLengthMm: number;
  sensorWidthMm: number;
  imageWidthPx: number;
  imageHeightPx: number;
}

export function parseDroneMetadata(meta: DroneMetadata): ParsedDroneGeometry | null {
  const latitude = Number(meta.latitude);
  const longitude = Number(meta.longitude);
  const altitudeMeters = Number(meta.altitudeMeters);
  const headingDegrees = meta.headingDegrees.trim() === '' ? 0 : Number(meta.headingDegrees);
  const focalLengthMm = Number(meta.focalLengthMm);
  const sensorWidthMm = Number(meta.sensorWidthMm);
  const imageWidthPx = Number(meta.imageWidthPx);
  const imageHeightPx = Number(meta.imageHeightPx);

  if (
    meta.latitude.trim() === '' ||
    meta.longitude.trim() === '' ||
    meta.altitudeMeters.trim() === '' ||
    meta.focalLengthMm.trim() === '' ||
    meta.sensorWidthMm.trim() === '' ||
    meta.imageWidthPx.trim() === '' ||
    meta.imageHeightPx.trim() === ''
  ) {
    return null;
  }

  if (
    !Number.isFinite(latitude) ||
    !Number.isFinite(longitude) ||
    !Number.isFinite(altitudeMeters) ||
    !Number.isFinite(headingDegrees) ||
    !Number.isFinite(focalLengthMm) ||
    !Number.isFinite(sensorWidthMm) ||
    !Number.isFinite(imageWidthPx) ||
    !Number.isFinite(imageHeightPx)
  ) {
    return null;
  }

  if (
    Math.abs(latitude) > 90 ||
    Math.abs(longitude) > 180 ||
    altitudeMeters <= 0 ||
    focalLengthMm <= 0 ||
    sensorWidthMm <= 0 ||
    imageWidthPx <= 0 ||
    imageHeightPx <= 0
  ) {
    return null;
  }

  return {
    latitude,
    longitude,
    altitudeMeters,
    headingDegrees,
    focalLengthMm,
    sensorWidthMm,
    imageWidthPx,
    imageHeightPx,
  };
}

/**
 * Estimates ground coordinates for a normalized bounding box [ymin, xmin, ymax, xmax] (0..1000)
 * using top-down nadir pinhole camera geometry. Returns "Location not provided" when any
 * required drone/camera metadata or bounding box is missing.
 */
export function estimateDetectionLocation(
  box2d: [number, number, number, number] | undefined,
  droneMeta: DroneMetadata
): DetectionLocation | 'Location not provided' {
  if (!box2d || box2d.length !== 4) {
    return 'Location not provided';
  }

  const geometry = parseDroneMetadata(droneMeta);
  if (!geometry) {
    return 'Location not provided';
  }

  const [ymin, xmin, ymax, xmax] = box2d;
  if (
    ![ymin, xmin, ymax, xmax].every(
      (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0 && v <= 1000
    )
  ) {
    return 'Location not provided';
  }

  // Normalized box center (0..1)
  const cxNorm = (xmin + xmax) / 2000;
  const cyNorm = (ymin + ymax) / 2000;

  // Ground footprint dimensions at nadir
  const groundWidthM =
    (geometry.altitudeMeters * geometry.sensorWidthMm) / geometry.focalLengthMm;
  const sensorHeightMm =
    geometry.sensorWidthMm * (geometry.imageHeightPx / geometry.imageWidthPx);
  const groundHeightM =
    (geometry.altitudeMeters * sensorHeightMm) / geometry.focalLengthMm;

  // Image-frame offsets in meters (x right, y up toward top of image)
  const dxImgM = (cxNorm - 0.5) * groundWidthM;
  const dyImgM = (0.5 - cyNorm) * groundHeightM;

  // Rotate by clockwise drone heading from North
  const headingRad = (geometry.headingDegrees * Math.PI) / 180;
  const eastM = dxImgM * Math.cos(headingRad) + dyImgM * Math.sin(headingRad);
  const northM = -dxImgM * Math.sin(headingRad) + dyImgM * Math.cos(headingRad);

  const latRad = (geometry.latitude * Math.PI) / 180;
  const cosLat = Math.max(0.01, Math.cos(latRad));

  const dLat = (northM / EARTH_RADIUS_WGS84_M) * (180 / Math.PI);
  const dLon = (eastM / (EARTH_RADIUS_WGS84_M * cosLat)) * (180 / Math.PI);

  return {
    latitude: Number((geometry.latitude + dLat).toFixed(6)),
    longitude: Number((geometry.longitude + dLon).toFixed(6)),
    source: 'drone-camera-estimate',
    label: APPROXIMATE_GEOREF_LABEL,
  };
}

export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return EARTH_RADIUS_MEAN_M * c;
}

export function computeMeanErrorMeters(errors: number[]): number | null {
  const valid = errors.filter((e) => typeof e === 'number' && Number.isFinite(e) && e >= 0);
  if (valid.length === 0) return null;
  const sum = valid.reduce((acc, val) => acc + val, 0);
  return sum / valid.length;
}

export function enrichDetectionWithGeoref(
  det: DetectedObject,
  sourceFileName: string,
  timestamp: string,
  droneMeta: DroneMetadata
): DetectedObject {
  const objectClass = det.objectClass ?? mapCategoryToObjectClass(det.category);
  const location = estimateDetectionLocation(det.box2d, droneMeta);
  const positioningSource = det.positioningSource ?? droneMeta.positioningSource ?? 'Unknown';

  return {
    ...det,
    objectClass,
    timestamp: det.timestamp ?? timestamp,
    sourceFileName: det.sourceFileName ?? sourceFileName,
    positioningSource,
    location,
  };
}
