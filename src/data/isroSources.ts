import { IsroSourceReference } from '../types/assessment';

export const ISRO_REFERENCE_CATALOG_TIMESTAMP = '2026-11-30 · Reference Catalog (Static Links)';

export const ISRO_SPACE_SOURCES: IsroSourceReference[] = [
  {
    id: 'isro-bhuvan',
    name: 'ISRO Bhuvan Geo-Portal & Disaster Services',
    operator: 'National Remote Sensing Centre (NRSC) / ISRO',
    portalUrl: 'https://bhuvan.nrsc.gov.in/',
    secondaryUrl: 'https://bhuvan-app1.nrsc.gov.in/disaster/disaster.php',
    secondaryLabel: 'Bhuvan Disaster Viewer',
    integrationStatus: 'External Reference Portal (No Live API Feed)',
    catalogTimestamp: ISRO_REFERENCE_CATALOG_TIMESTAMP,
    sensorsAndProducts:
      'Resourcesat-2/2A (LISS-III, LISS-IV, AWiFS), Cartosat-2/3 high-resolution imagery, Flood Inundation & Forest Fire layers',
    disasterUseCase:
      'Cross-verify flooded street corridors, pre/post-event inundation extent, and high-resolution building footprints for coordinate sectors.',
    relevantDisasterKeywords: ['flood', 'surge', 'bridge', 'river', 'urban', 'collapse'],
  },
  {
    id: 'isro-mosdac',
    name: 'MOSDAC — Meteorological & Oceanographic Satellite Data Archival Centre',
    operator: 'Space Applications Centre (SAC) / ISRO',
    portalUrl: 'https://www.mosdac.gov.in/',
    secondaryUrl: 'https://www.mosdac.gov.in/live/index_one.php',
    secondaryLabel: 'MOSDAC Live Weather Viewer',
    integrationStatus: 'External Reference Portal (No Live API Feed)',
    catalogTimestamp: ISRO_REFERENCE_CATALOG_TIMESTAMP,
    sensorsAndProducts:
      'INSAT-3D, INSAT-3DR, INSAT-3DS meteorological imagery, Heavy Rainfall Alerts, Cyclone Track & Ocean State Forecasts',
    disasterUseCase:
      'Assess ongoing storm-surge, convective rainfall accumulation, and cyclonic wind advisories impacting rescue boat or UAV sorties.',
    relevantDisasterKeywords: ['flood', 'storm', 'surge', 'coastal', 'cyclone', 'rain'],
  },
  {
    id: 'isro-dms',
    name: 'ISRO Disaster Management Support (DMS) & NDEM',
    operator: 'NRSC / ISRO Decision Support Centre (DSC)',
    portalUrl: 'https://www.nrsc.gov.in/Disaster_Management_Support',
    secondaryUrl: 'https://ndem.nrsc.gov.in/',
    secondaryLabel: 'NDEM Emergency Portal',
    integrationStatus: 'External Reference Portal (No Live API Feed)',
    catalogTimestamp: ISRO_REFERENCE_CATALOG_TIMESTAMP,
    sensorsAndProducts:
      'EOS-04 (RISAT-1A) C-band SAR all-weather flood mapping, Landslide Hazard Zonation, Near-Real-Time Damage Assessment Reports',
    disasterUseCase:
      'Consult cloud-penetrating SAR flood products, riverine bridge washout advisories, and national emergency response map layers.',
    relevantDisasterKeywords: ['bridge', 'washout', 'landslide', 'collapse', 'flood', 'urban'],
  },
];
