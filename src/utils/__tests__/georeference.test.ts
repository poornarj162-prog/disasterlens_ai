import { describe, expect, it } from 'vitest';
import {
  APPROXIMATE_GEOREF_LABEL,
  computeMeanErrorMeters,
  enrichDetectionWithGeoref,
  estimateDetectionLocation,
  haversineDistanceMeters,
  mapCategoryToObjectClass,
} from '../georeference';
import {
  buildDetectionsCsv,
  buildDetectionsGeoJson,
  hasRealDetectionLocation,
} from '../detectionExport';
import { findNearestFacilities, parseFacilitiesInput } from '../facilityParser';
import { DetectedObject, DroneMetadata } from '../../types/assessment';

const VALID_DRONE_META: DroneMetadata = {
  latitude: '29.279400',
  longitude: '-94.825600',
  altitudeMeters: '100',
  headingDegrees: '0',
  focalLengthMm: '10',
  sensorWidthMm: '10',
  imageWidthPx: '1000',
  imageHeightPx: '1000',
  positioningSource: 'Unknown',
};

describe('Approximate Georeferencing Formula', () => {
  it('maps normalized image center [400, 400, 600, 600] to exact drone nadir coordinates', () => {
    const result = estimateDetectionLocation([400, 400, 600, 600], VALID_DRONE_META);
    expect(result).not.toBe('Location not provided');
    if (typeof result === 'object') {
      expect(result.latitude).toBeCloseTo(29.2794, 5);
      expect(result.longitude).toBeCloseTo(-94.8256, 5);
      expect(result.source).toBe('drone-camera-estimate');
      expect(result.label).toBe(APPROXIMATE_GEOREF_LABEL);
    }
  });

  it('shifts north when heading=0 and detection is in top half, and east when heading=90', () => {
    const heading0 = estimateDetectionLocation([0, 400, 200, 600], {
      ...VALID_DRONE_META,
      headingDegrees: '0',
    });
    const heading90 = estimateDetectionLocation([0, 400, 200, 600], {
      ...VALID_DRONE_META,
      headingDegrees: '90',
    });

    expect(typeof heading0).toBe('object');
    expect(typeof heading90).toBe('object');
    if (typeof heading0 === 'object' && typeof heading90 === 'object') {
      expect(heading0.latitude).toBeGreaterThan(29.2794);
      expect(heading0.longitude).toBeCloseTo(-94.8256, 5);

      expect(heading90.longitude).toBeGreaterThan(-94.8256);
      expect(heading90.latitude).toBeCloseTo(29.2794, 5);

      const dist0 = haversineDistanceMeters(29.2794, -94.8256, heading0.latitude, heading0.longitude);
      const dist90 = haversineDistanceMeters(29.2794, -94.8256, heading90.latitude, heading90.longitude);
      expect(dist0).toBeGreaterThan(39);
      expect(dist0).toBeLessThan(41);
      expect(dist90).toBeGreaterThan(39);
      expect(dist90).toBeLessThan(41);
    }
  });

  it('returns "Location not provided" when any drone parameter or bounding box is missing', () => {
    expect(estimateDetectionLocation(undefined, VALID_DRONE_META)).toBe('Location not provided');
    expect(
      estimateDetectionLocation([100, 100, 200, 200], {
        ...VALID_DRONE_META,
        altitudeMeters: '',
      })
    ).toBe('Location not provided');
    expect(
      estimateDetectionLocation([100, 100, 200, 200], {
        ...VALID_DRONE_META,
        focalLengthMm: '0',
      })
    ).toBe('Location not provided');
  });

  it('maps object categories into the 4 normalized export classes', () => {
    expect(mapCategoryToObjectClass('Person')).toBe('person');
    expect(mapCategoryToObjectClass('Vehicle')).toBe('vehicle');
    expect(mapCategoryToObjectClass('Building')).toBe('building');
    expect(mapCategoryToObjectClass('Flood Region')).toBe('affected area');
    expect(mapCategoryToObjectClass('Infrastructure')).toBe('affected area');
    expect(mapCategoryToObjectClass('Debris / Hazard')).toBe('affected area');
  });

  it('defaults positioningSource to Unknown and propagates user-declared NavIC selection', () => {
    const baseDet: DetectedObject = {
      id: 'det-src-1',
      label: 'Test Roof',
      category: 'Building',
      count: 1,
      confidence: 90,
      condition: 'Intact',
      notes: '',
      box2d: [400, 400, 600, 600],
    };

    const defaultEnriched = enrichDetectionWithGeoref(
      baseDet,
      'frame.jpg',
      '2026-11-30T10:00:00Z',
      { ...VALID_DRONE_META, positioningSource: undefined }
    );
    expect(defaultEnriched.positioningSource).toBe('Unknown');

    const navicEnriched = enrichDetectionWithGeoref(
      baseDet,
      'frame.jpg',
      '2026-11-30T10:00:00Z',
      { ...VALID_DRONE_META, positioningSource: 'NavIC' }
    );
    expect(navicEnriched.positioningSource).toBe('NavIC');
  });
});

describe('Haversine Distance & Accuracy Error Calculation', () => {
  it('returns 0 meters for identical coordinates', () => {
    expect(haversineDistanceMeters(29.2794, -94.8256, 29.2794, -94.8256)).toBe(0);
  });

  it('computes ~111.195 km per 1 degree of latitude along a meridian', () => {
    const d = haversineDistanceMeters(0, 0, 1, 0);
    expect(d).toBeGreaterThan(111000);
    expect(d).toBeLessThan(111400);
  });

  it('calculates mean error and returns null when empty', () => {
    expect(computeMeanErrorMeters([])).toBeNull();
    expect(computeMeanErrorMeters([10, 20, 30])).toBe(20);
  });
});

describe('GeoJSON & CSV Detection Export with Positioning Source', () => {
  const sampleDetections: DetectedObject[] = [
    {
      id: 'd1',
      label: 'Stranded Persons on Roof',
      category: 'Person',
      objectClass: 'person',
      count: 2,
      confidence: 88,
      condition: 'Isolated',
      notes: 'Visible on rooftop',
      box2d: [200, 200, 300, 300],
      timestamp: '2026-11-30T10:00:00Z',
      sourceFileName: 'drone_01.jpg',
      positioningSource: 'NavIC',
      location: {
        latitude: 29.27967,
        longitude: -94.82585,
        source: 'drone-camera-estimate',
        label: APPROXIMATE_GEOREF_LABEL,
      },
    },
    {
      id: 'd2',
      label: 'Submerged Sedan',
      category: 'Vehicle',
      objectClass: 'vehicle',
      count: 1,
      confidence: 80,
      condition: 'Flooded',
      notes: '=SUM(A1:A2)',
      timestamp: '2026-11-30T10:00:00Z',
      sourceFileName: 'drone_01.jpg',
      location: 'Location not provided',
    },
    {
      id: 'd3',
      label: 'Demo Flood Zone',
      category: 'Flood Region',
      objectClass: 'affected area',
      count: 1,
      confidence: 90,
      condition: 'Inundated',
      notes: 'Simulated location must be excluded from GeoJSON',
      timestamp: '2026-11-30T10:00:00Z',
      sourceFileName: 'demo.jpg',
      location: {
        latitude: 13.0,
        longitude: 80.2,
        source: 'simulated-demo',
        label: 'Simulated Demo',
      },
    },
  ];

  it('GeoJSON includes only real/estimated detections along with positioningSource and declaration note', () => {
    expect(hasRealDetectionLocation(sampleDetections[0])).toBe(true);
    expect(hasRealDetectionLocation(sampleDetections[1])).toBe(false);
    expect(hasRealDetectionLocation(sampleDetections[2])).toBe(false);

    const exported = buildDetectionsGeoJson(sampleDetections);
    expect(exported.exportedCount).toBe(1);
    expect(exported.skippedCount).toBe(2);

    const parsed = JSON.parse(exported.jsonString);
    expect(parsed.type).toBe('FeatureCollection');
    expect(parsed.features).toHaveLength(1);
    expect(parsed.features[0].geometry.coordinates).toEqual([-94.82585, 29.27967]);
    expect(parsed.features[0].properties.objectClass).toBe('person');
    expect(parsed.features[0].properties.sourceFileName).toBe('drone_01.jpg');
    expect(parsed.features[0].properties.positioningSource).toBe('NavIC');
    expect(parsed.features[0].properties.positioningSourceNote).toContain(
      'Positioning source is user-declared'
    );
  });

  it('CSV exports positioning_source column (defaulting to Unknown), preserves "Location not provided", and neutralizes formula prefixes', () => {
    const csv = buildDetectionsCsv(sampleDetections);
    const lines = csv.split('\n');
    expect(lines).toHaveLength(4); // header + 3 detections
    expect(lines[0]).toContain('positioning_source');
    expect(lines[1]).toContain('person');
    expect(lines[1]).toContain('drone_01.jpg');
    expect(lines[1]).toContain('NavIC');
    expect(lines[2]).toContain('Unknown');
    expect(lines[2]).toContain('Location not provided');
    expect(lines[2]).toContain("'=SUM(A1:A2)");
  });
});

describe('Geospatial Facility Context Parser & Nearest Match', () => {
  it('parses CSV and GeoJSON facility inputs and finds nearest facility via Haversine', () => {
    const csvFacilities = parseFacilitiesInput(
      `name,type,latitude,longitude\nDistrict Hospital,hospital,29.2810,-94.8200\nNorth Shelter,shelter,29.2900,-94.8400`
    );
    expect(csvFacilities).toHaveLength(2);
    expect(csvFacilities[0].type).toBe('hospital');

    const geojsonFacilities = parseFacilitiesInput(
      JSON.stringify({
        type: 'FeatureCollection',
        features: [
          {
            type: 'Feature',
            geometry: { type: 'Point', coordinates: [-94.825, 29.2795] },
            properties: { name: 'Relief Camp A', type: 'shelter' },
          },
        ],
      })
    );
    expect(geojsonFacilities).toHaveLength(1);

    const dets: DetectedObject[] = [
      {
        id: 'det-1',
        label: 'Roof Rescue Group',
        category: 'Person',
        count: 3,
        confidence: 92,
        condition: 'Stranded',
        notes: '',
        location: {
          latitude: 29.2794,
          longitude: -94.8256,
          source: 'drone-camera-estimate',
          label: APPROXIMATE_GEOREF_LABEL,
        },
      },
    ];

    const matches = findNearestFacilities(dets, [...csvFacilities, ...geojsonFacilities]);
    expect(matches).toHaveLength(1);
    expect(matches[0].facility.name).toBe('Relief Camp A');
    expect(matches[0].distanceMeters).toBeLessThan(100);
  });

  it('returns empty matches when no facility data is provided', () => {
    expect(findNearestFacilities([], [])).toEqual([]);
  });
});
