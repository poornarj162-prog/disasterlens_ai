import { DetectedObject, ExportObjectClass } from '../types/assessment';
import { mapCategoryToObjectClass } from './georeference';

export type DetectionClassFilter = 'all' | ExportObjectClass;

export interface DetectionFilterCriteria {
  selectedClass: DetectionClassFilter;
  minConfidence: number;
}

export const DETECTION_CLASS_FILTER_OPTIONS: Array<{
  value: DetectionClassFilter;
  label: string;
}> = [
  { value: 'all', label: 'All' },
  { value: 'person', label: 'person' },
  { value: 'vehicle', label: 'vehicle' },
  { value: 'building', label: 'building' },
  { value: 'affected area', label: 'affected area' },
];

export function getNormalizedObjectClass(det: DetectedObject): ExportObjectClass {
  return det.objectClass ?? mapCategoryToObjectClass(det.category);
}

export function filterDetections(
  detections: DetectedObject[],
  criteria: DetectionFilterCriteria
): DetectedObject[] {
  const minConf = Number.isFinite(criteria.minConfidence)
    ? Math.max(0, Math.min(100, criteria.minConfidence))
    : 0;

  return detections.filter((det) => {
    if (det.confidence < minConf) {
      return false;
    }
    if (criteria.selectedClass !== 'all') {
      const normalized = getNormalizedObjectClass(det);
      if (normalized !== criteria.selectedClass) {
        return false;
      }
    }
    return true;
  });
}
