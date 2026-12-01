export type DamageSeverity =
  | 'Critical'
  | 'Severe'
  | 'Moderate'
  | 'Minor'
  | 'Minimal'
  | 'Undetermined';

export type ObjectCategory =
  | 'Person'
  | 'Vehicle'
  | 'Building'
  | 'Flood Region'
  | 'Infrastructure'
  | 'Debris / Hazard';

export type ExportObjectClass =
  | 'person'
  | 'vehicle'
  | 'building'
  | 'affected area';

export type InfrastructureStatus =
  | 'Destroyed / Collapsed'
  | 'Severely Damaged / Flooded'
  | 'Partially Impacted'
  | 'Passable / Intact'
  | 'Not Observed';

export type RecommendationPriority =
  | 'P1 - Immediate'
  | 'P2 - Urgent'
  | 'P3 - Sustainment';

export type HumanReviewStatus =
  | 'Pending Review'
  | 'Approved'
  | 'Flagged'
  | 'Dismissed';

export type DetectionReviewStatus =
  | 'Unreviewed'
  | 'Confirmed'
  | 'Rejected';

export type PositioningSource =
  | 'Unknown'
  | 'GPS'
  | 'NavIC'
  | 'Multi-constellation';

export interface DetectionLocation {
  latitude: number;
  longitude: number;
  source: 'exif-gps' | 'drone-camera-estimate' | 'simulated-demo';
  label: string;
}

export interface DetectedObject {
  id: string;
  label: string;
  category: ObjectCategory;
  objectClass?: ExportObjectClass;
  count: number;
  confidence: number;
  condition: string;
  notes: string;
  /** Normalized [ymin, xmin, ymax, xmax] in 0..1000 image coordinate space */
  box2d?: [number, number, number, number];
  timestamp?: string;
  videoTimestampSec?: number;
  sourceFileName?: string;
  positioningSource?: PositioningSource;
  operatorReview?: DetectionReviewStatus;
  location?: DetectionLocation | 'Location not provided';
}

export interface InfrastructureAssessment {
  category: string;
  status: InfrastructureStatus;
  affectedExtent: string;
  explanation: string;
  confidence: number;
}

export interface EmergencyRecommendation {
  id: string;
  priority: RecommendationPriority;
  title: string;
  unitType: string;
  actionSteps: string;
  rationale: string;
  linkedObservations: string[];
  reviewStatus: HumanReviewStatus;
  operatorNote?: string;
}

export interface GeoLocationData {
  latitude: number;
  longitude: number;
  altitudeMeters?: number;
  capturedAt?: string;
  cameraModel?: string;
  source: 'exif-gps' | 'simulated-demo';
  locationLabel: string;
  estimatedRadiusMeters: number;
}

export interface DroneMetadata {
  latitude: string;
  longitude: string;
  altitudeMeters: string;
  headingDegrees: string;
  focalLengthMm: string;
  sensorWidthMm: string;
  imageWidthPx: string;
  imageHeightPx: string;
  positioningSource?: PositioningSource;
}

export interface AccuracyCheckEntry {
  detectionId: string;
  detectionLabel: string;
  estimatedLat: number;
  estimatedLon: number;
  trueLat: string;
  trueLon: string;
  errorMeters: number | null;
}

export interface FacilityRecord {
  id: string;
  name: string;
  type: 'hospital' | 'shelter' | 'road' | 'other';
  latitude: number;
  longitude: number;
  notes?: string;
}

export interface NearestFacilityMatch {
  detectionId: string;
  detectionLabel: string;
  facility: FacilityRecord;
  distanceMeters: number;
}

export interface VideoSampledFrame {
  id: string;
  frameIndex: number;
  timestampSec: number;
  timestampLabel: string;
  dataUrl: string;
  base64: string;
  mimeType: string;
  width: number;
  height: number;
  assessment: DisasterAssessment | null;
  error?: string;
}

export type AppTab =
  | 'overview'
  | 'analyse'
  | 'map'
  | 'compare'
  | 'pipeline'
  | 'accuracy'
  | 'report'
  | 'chennai'
  | 'helplines'
  | 'isro-hub'
  | 'about';

export interface ComparisonImageSlot {
  dataUrl: string;
  base64: string;
  mimeType: string;
  fileName: string;
}

export interface BeforeAfterComparisonResult {
  analyzedAt: string;
  beforeFileName: string;
  afterFileName: string;
  label: 'AI-estimated, not verified';
  summary: string;
  changeCategories: Array<{
    areaOrFeature: string;
    changeType: 'New Flooding' | 'Structural Damage' | 'Debris / Blocked Access' | 'Unchanged' | 'Other';
    description: string;
    confidence: number;
  }>;
  limitations: string[];
}

export interface ImageMetadataInfo {
  fileName: string;
  mimeType: string;
  fileSizeBytes?: number;
  compressedSizeBytes?: number;
  width?: number;
  height?: number;
  compressedWidth?: number;
  compressedHeight?: number;
  hasExifGps: boolean;
  cameraModel?: string;
  capturedAt?: string;
  focalLengthMm?: number;
  altitudeMeters?: number;
  headingDegrees?: number;
}

export interface DisasterAssessment {
  id: string;
  analysisSource: 'gemini-vision' | 'demonstration-baseline';
  modelUsed?: string;
  analyzedAt: string;
  disasterType: string;
  overallSeverity: DamageSeverity;
  severityConfidence: number;
  severitySummary: string;
  affectedAreaSummary: string;
  estimatedAffectedPercent: number | null;
  imageObservations: string;
  detectedObjects: DetectedObject[];
  infrastructureBreakdown: InfrastructureAssessment[];
  recommendations: EmergencyRecommendation[];
  limitations: string[];
}

export interface DemoScenario {
  id: string;
  title: string;
  shortLabel: string;
  imageryType: string;
  imageUrl: string;
  summary: string;
  geoLocation: GeoLocationData;
  metadata: ImageMetadataInfo;
  baselineAssessment: DisasterAssessment;
}

export interface IsroSourceReference {
  id: string;
  name: string;
  operator: string;
  portalUrl: string;
  secondaryUrl?: string;
  secondaryLabel?: string;
  integrationStatus: 'External Reference Portal (No Live API Feed)';
  catalogTimestamp: string;
  sensorsAndProducts: string;
  disasterUseCase: string;
  relevantDisasterKeywords: string[];
}
