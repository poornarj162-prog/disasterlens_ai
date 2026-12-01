import { describe, expect, it, vi } from 'vitest';
import {
  AnalysisResultCache,
  buildAnalysisCacheKey,
  computeContentHash,
} from '../analysisCache';
import {
  buildDetectionsCsv,
  buildDetectionsGeoJson,
} from '../detectionExport';
import { filterDetections } from '../detectionFilter';
import {
  calculateTargetDimensions,
  estimateBase64ByteLength,
  formatFileSize,
} from '../exif';
import { APPROXIMATE_GEOREF_LABEL } from '../georeference';
import { DetectedObject, DisasterAssessment } from '../../types/assessment';

const SAMPLE_ASSESSMENT: DisasterAssessment = {
  id: 'assess-test-1',
  analysisSource: 'gemini-vision',
  modelUsed: 'gemini-4-hydrogen',
  analyzedAt: '2026-11-30T12:00:00.000Z',
  disasterType: 'Urban Flood',
  overallSeverity: 'Severe',
  severityConfidence: 88,
  severitySummary: 'Standing floodwater covers arterial road.',
  affectedAreaSummary: 'Lower corridor flooded.',
  estimatedAffectedPercent: 45,
  imageObservations: 'People on roof, two cars stalled.',
  detectedObjects: [
    {
      id: 'det-1',
      label: 'Stranded Persons',
      category: 'Person',
      objectClass: 'person',
      count: 3,
      confidence: 92,
      condition: 'Stranded',
      notes: 'Standing on roof terrace',
      box2d: [100, 100, 300, 300],
      operatorReview: 'Unreviewed',
    },
  ],
  infrastructureBreakdown: [],
  recommendations: [],
  limitations: ['Single frame only.'],
};

describe('Result Caching (fileName + size + content hash)', () => {
  it('stores and retrieves cached assessments by fileName, size, and hash without re-invoking API', async () => {
    const cache = new AnalysisResultCache();
    const bytes = new Uint8Array([10, 20, 30, 40, 50, 60]);
    const hash = await computeContentHash(bytes);
    const keyInput = {
      fileName: 'flood_scene.jpg',
      fileSizeBytes: bytes.byteLength,
      contentHash: hash,
    };

    const apiSpy = vi.fn(async () => SAMPLE_ASSESSMENT);

    // First open: cache miss -> calls API once
    let entry = cache.get(keyInput);
    if (!entry) {
      const fresh = await apiSpy();
      cache.set(keyInput, fresh);
      entry = cache.get(keyInput);
    }
    expect(apiSpy).toHaveBeenCalledTimes(1);
    expect(entry?.assessment.id).toBe('assess-test-1');

    // Second open of identical file: cache hit -> does NOT call API again
    const cachedSecond = cache.get({
      fileName: 'flood_scene.jpg',
      fileSizeBytes: bytes.byteLength,
      contentHash: await computeContentHash(new Uint8Array([10, 20, 30, 40, 50, 60])),
    });
    expect(cachedSecond).not.toBeNull();
    expect(apiSpy).toHaveBeenCalledTimes(1);

    // Different file content or size misses cache
    const differentHash = await computeContentHash(new Uint8Array([99, 20, 30, 40, 50, 60]));
    expect(
      cache.get({
        fileName: 'flood_scene.jpg',
        fileSizeBytes: bytes.byteLength,
        contentHash: differentHash,
      })
    ).toBeNull();

    expect(buildAnalysisCacheKey(keyInput)).toContain('flood_scene.jpg::6::');
  });
});

describe('Detection Class & Confidence Slider Filter', () => {
  const detections: DetectedObject[] = [
    {
      id: 'd-person',
      label: 'Persons on Roof',
      category: 'Person',
      objectClass: 'person',
      count: 2,
      confidence: 91,
      condition: 'Isolated',
      notes: '',
    },
    {
      id: 'd-vehicle',
      label: 'Submerged Car',
      category: 'Vehicle',
      objectClass: 'vehicle',
      count: 1,
      confidence: 65,
      condition: 'Flooded',
      notes: '',
    },
    {
      id: 'd-building',
      label: 'Damaged Warehouse',
      category: 'Building',
      objectClass: 'building',
      count: 1,
      confidence: 80,
      condition: 'Roof torn',
      notes: '',
    },
    {
      id: 'd-area',
      label: 'Flooded Roadway',
      category: 'Flood Region',
      count: 1,
      confidence: 55,
      condition: 'Inundated',
      notes: '',
    },
  ];

  it('filters by normalized class (person, vehicle, building, affected area)', () => {
    expect(
      filterDetections(detections, { selectedClass: 'all', minConfidence: 0 })
    ).toHaveLength(4);
    expect(
      filterDetections(detections, { selectedClass: 'person', minConfidence: 0 }).map(
        (d) => d.id
      )
    ).toEqual(['d-person']);
    expect(
      filterDetections(detections, { selectedClass: 'affected area', minConfidence: 0 }).map(
        (d) => d.id
      )
    ).toEqual(['d-area']);
  });

  it('filters by minimum confidence slider threshold and combines with class filter', () => {
    expect(
      filterDetections(detections, { selectedClass: 'all', minConfidence: 70 }).map(
        (d) => d.id
      )
    ).toEqual(['d-person', 'd-building']);

    expect(
      filterDetections(detections, { selectedClass: 'vehicle', minConfidence: 70 })
    ).toHaveLength(0);

    expect(
      filterDetections(detections, { selectedClass: 'vehicle', minConfidence: 60 }).map(
        (d) => d.id
      )
    ).toEqual(['d-vehicle']);
  });
});

describe('Operator Review Status in GeoJSON & CSV Exports (with Filtered Option)', () => {
  const reviewedDetections: DetectedObject[] = [
    {
      id: 'rev-1',
      label: 'Confirmed Rescue Target',
      category: 'Person',
      objectClass: 'person',
      count: 2,
      confidence: 94,
      operatorReview: 'Confirmed',
      condition: 'Stranded',
      notes: 'Verified by operator',
      sourceFileName: 'mission_01.jpg',
      timestamp: '2026-11-30T11:00:00Z',
      positioningSource: 'GPS',
      location: {
        latitude: 13.0827,
        longitude: 80.2707,
        source: 'drone-camera-estimate',
        label: APPROXIMATE_GEOREF_LABEL,
      },
    },
    {
      id: 'rev-2',
      label: 'False Positive Shadow',
      category: 'Vehicle',
      objectClass: 'vehicle',
      count: 1,
      confidence: 45,
      operatorReview: 'Rejected',
      condition: 'Unclear',
      notes: 'Actually tree shadow',
      sourceFileName: 'mission_01.jpg',
      timestamp: '2026-11-30T11:00:00Z',
      positioningSource: 'GPS',
      location: {
        latitude: 13.083,
        longitude: 80.271,
        source: 'drone-camera-estimate',
        label: APPROXIMATE_GEOREF_LABEL,
      },
    },
    {
      id: 'rev-3',
      label: 'Pending Building Check',
      category: 'Building',
      objectClass: 'building',
      count: 1,
      confidence: 78,
      condition: 'Water at plinth',
      notes: '',
      sourceFileName: 'mission_01.jpg',
      timestamp: '2026-11-30T11:00:00Z',
      location: 'Location not provided',
    },
  ];

  it('writes operatorReview into GeoJSON Feature properties and operator_review column into CSV', () => {
    const geojson = buildDetectionsGeoJson(reviewedDetections);
    const parsed = JSON.parse(geojson.jsonString);
    expect(parsed.features).toHaveLength(2);
    expect(parsed.features[0].properties.operatorReview).toBe('Confirmed');
    expect(parsed.features[1].properties.operatorReview).toBe('Rejected');

    const csv = buildDetectionsCsv(reviewedDetections);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('operator_review');
    expect(lines[1]).toContain('Confirmed');
    expect(lines[2]).toContain('Rejected');
    expect(lines[3]).toContain('Unreviewed');
  });

  it('exports only filtered detections when filtered list is passed', () => {
    const filtered = filterDetections(reviewedDetections, {
      selectedClass: 'person',
      minConfidence: 80,
    });
    const geojsonFiltered = buildDetectionsGeoJson(filtered);
    expect(geojsonFiltered.exportedCount).toBe(1);
    const csvFiltered = buildDetectionsCsv(filtered);
    expect(csvFiltered.split('\n')).toHaveLength(2); // header + 1 row
  });
});

describe('Image Compression Sizing & Byte Length Calculation', () => {
  it('resizes oversized landscape and portrait dimensions to max 1600px on longest side', () => {
    const landscape = calculateTargetDimensions(4000, 3000, 1600);
    expect(landscape.resized).toBe(true);
    expect(landscape.width).toBe(1600);
    expect(landscape.height).toBe(1200);

    const portrait = calculateTargetDimensions(2400, 3200, 1600);
    expect(portrait.resized).toBe(true);
    expect(portrait.width).toBe(1200);
    expect(portrait.height).toBe(1600);

    const alreadySmall = calculateTargetDimensions(1280, 720, 1600);
    expect(alreadySmall.resized).toBe(false);
    expect(alreadySmall.width).toBe(1280);
    expect(alreadySmall.height).toBe(720);
  });

  it('estimates exact decoded byte size from base64 strings and formats sizes cleanly', () => {
    // "Hello" -> "SGVsbG8=" (8 chars, 1 padding -> 5 bytes)
    expect(estimateBase64ByteLength('SGVsbG8=')).toBe(5);
    // "Hi" -> "SGk=" (4 chars, 1 padding -> 2 bytes)
    expect(estimateBase64ByteLength('data:image/jpeg;base64,SGk=')).toBe(2);
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(418 * 1024)).toBe('418 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.50 MB');
  });
});
