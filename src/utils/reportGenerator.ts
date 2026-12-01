import {
  AccuracyCheckEntry,
  BeforeAfterComparisonResult,
  DetectedObject,
  DisasterAssessment,
  DroneMetadata,
  FacilityRecord,
  GeoLocationData,
  ImageMetadataInfo,
  NearestFacilityMatch,
} from '../types/assessment';
import { hasRealDetectionLocation } from './detectionExport';
import { APPROXIMATE_GEOREF_LABEL, mapCategoryToObjectClass } from './georeference';

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function sanitizeImageSrc(src: string): string {
  if (
    src.startsWith('data:image/') ||
    src.startsWith('/src/assets/') ||
    src.startsWith('https://')
  ) {
    return src;
  }
  return '';
}

export interface BuildReportParams {
  assessment: DisasterAssessment;
  detections?: DetectedObject[];
  geoLocation: GeoLocationData | null;
  metadata: ImageMetadataInfo;
  imageUrl: string;
  droneMetadata?: DroneMetadata;
  accuracyResults?: AccuracyCheckEntry[];
  meanErrorMeters?: number | null;
  videoFrameCount?: number;
  videoIntervalSec?: number;
  comparison?: BeforeAfterComparisonResult | null;
  facilities?: FacilityRecord[];
  nearestMatches?: NearestFacilityMatch[];
}

export function buildHtmlReport(params: BuildReportParams): string {
  const {
    assessment,
    detections = assessment.detectedObjects,
    geoLocation,
    metadata,
    imageUrl,
    droneMetadata,
    accuracyResults = [],
    meanErrorMeters = null,
    videoFrameCount = 0,
    videoIntervalSec,
    comparison = null,
    facilities = [],
    nearestMatches = [],
  } = params;

  const generatedTimestamp = new Date().toLocaleString();
  const safeImageUrl = sanitizeImageSrc(imageUrl);
  const declaredSource = droneMetadata?.positioningSource ?? 'Unknown';

  const locationClass =
    geoLocation?.source === 'exif-gps' ? 'verified' : 'notice';
  const locationText = geoLocation
    ? geoLocation.source === 'exif-gps'
      ? `Verified EXIF GNSS position (GPS / NavIC / other): (${geoLocation.latitude.toFixed(6)}, ${geoLocation.longitude.toFixed(6)}) extracted directly from image metadata.`
      : `SIMULATED DEMONSTRATION LOCATION (${geoLocation.latitude.toFixed(4)}, ${geoLocation.longitude.toFixed(4)}) — ${escapeHtml(geoLocation.locationLabel)}. Do not treat as verified real-world GNSS coordinates.`
    : 'NO EMBEDDED EXIF GNSS position (GPS / NavIC / other) FOUND — Coordinates are unavailable for this uploaded media and were not fabricated.';

  const geotaggedCount = detections.filter(hasRealDetectionLocation).length;

  const objectRows = detections
    .map((obj) => {
      const objectClass = obj.objectClass ?? mapCategoryToObjectClass(obj.category);
      const boxText = obj.box2d ? `[${obj.box2d.join(', ')}]` : 'Not localized';
      const hasLoc =
        obj.location &&
        obj.location !== 'Location not provided' &&
        typeof obj.location === 'object';
      const locCell = hasLoc
        ? `${(obj.location as { latitude: number }).latitude.toFixed(6)}, ${(obj.location as { longitude: number }).longitude.toFixed(6)}<br/><small>${escapeHtml((obj.location as { label: string }).label)}</small>`
        : 'Location not provided';
      const tsText =
        typeof obj.videoTimestampSec === 'number'
          ? `${obj.timestamp ?? ''} (Video ${obj.videoTimestampSec.toFixed(1)}s)`
          : obj.timestamp ?? '';

      return `
      <tr>
        <td><strong>${escapeHtml(obj.label)}</strong><br/><small>${escapeHtml(obj.condition)}</small></td>
        <td>${escapeHtml(objectClass)}</td>
        <td class="num">${obj.count}</td>
        <td class="num">${obj.confidence}%</td>
        <td>${escapeHtml(obj.operatorReview ?? 'Unreviewed')}</td>
        <td class="mono">${escapeHtml(boxText)}</td>
        <td>${locCell}<br/><small>Source: ${escapeHtml(obj.positioningSource ?? declaredSource)}</small></td>
        <td class="mono">${escapeHtml(obj.sourceFileName ?? metadata.fileName)}<br/><small>${escapeHtml(tsText)}</small></td>
      </tr>`;
    })
    .join('');

  const infraRows = assessment.infrastructureBreakdown
    .map(
      (item) => `
      <tr>
        <td><strong>${escapeHtml(item.category)}</strong></td>
        <td>${escapeHtml(item.status)}</td>
        <td>${escapeHtml(item.affectedExtent)}</td>
        <td>${escapeHtml(item.explanation)}</td>
        <td class="num">${item.confidence}%</td>
      </tr>`
    )
    .join('');

  const rankedRecommendations = [...assessment.recommendations].sort((a, b) => {
    const rank = (p: string) =>
      p === 'P1 - Immediate' ? 1 : p === 'P2 - Urgent' ? 2 : 3;
    return rank(a.priority) - rank(b.priority);
  });

  const recRows = rankedRecommendations
    .map((rec, idx) => {
      const linkedDets = detections.filter((d) =>
        rec.linkedObservations.some(
          (obs) =>
            d.label.toLowerCase().includes(obs.toLowerCase()) ||
            obs.toLowerCase().includes(d.label.toLowerCase())
        )
      );
      const firstGeo = linkedDets.find(hasRealDetectionLocation);
      const nearest = firstGeo
        ? nearestMatches.find((m) => m.detectionId === firstGeo.id)
        : undefined;

      const basedOnText =
        linkedDets.length > 0
          ? linkedDets
              .map(
                (d) =>
                  `${d.label} (${d.objectClass ?? mapCategoryToObjectClass(d.category)}, ${d.confidence}%)`
              )
              .join('; ')
          : rec.linkedObservations.join('; ') || 'Scene-level assessment';

      const locLine = firstGeo
        ? `${(firstGeo.location as { latitude: number }).latitude.toFixed(6)}, ${(firstGeo.location as { longitude: number }).longitude.toFixed(6)} (${APPROXIMATE_GEOREF_LABEL})`
        : 'Location not provided';

      const facLine =
        facilities.length === 0
          ? 'No facility data provided'
          : nearest
            ? `${nearest.facility.name} (${nearest.facility.type}, ${nearest.distanceMeters} m)`
            : 'Requires georeferenced detection';

      return `
      <div class="rec-card">
        <div class="rec-header">
          <span class="rec-priority">Rank #${idx + 1} · ${escapeHtml(rec.priority)}</span>
          <span class="rec-review">Human Review: ${escapeHtml(rec.reviewStatus)}</span>
        </div>
        <h4>${escapeHtml(rec.title)}</h4>
        <p class="meta">Recommended Unit: ${escapeHtml(rec.unitType)}</p>
        <p><strong>Action:</strong> ${escapeHtml(rec.actionSteps)}</p>
        <p><strong>Why:</strong> ${escapeHtml(rec.rationale)}</p>
        <p><strong>Based on Detections:</strong> ${escapeHtml(basedOnText)}</p>
        <p class="meta"><strong>Target Location:</strong> ${escapeHtml(locLine)} · <strong>Nearest Facility:</strong> ${escapeHtml(facLine)}</p>
        ${
          rec.operatorNote
            ? `<p><strong>Operator Note:</strong> ${escapeHtml(rec.operatorNote)}</p>`
            : ''
        }
      </div>`;
    })
    .join('');

  const checkedAccuracy = accuracyResults.filter((r) => r.errorMeters !== null);
  const accuracySection =
    checkedAccuracy.length > 0
      ? `
    <h2>4. Accuracy Check (Haversine Ground-Truth Error)</h2>
    <table>
      <thead>
        <tr>
          <th>Detection</th>
          <th class="mono">Estimated Lat, Lon</th>
          <th class="mono">True Lat, Lon</th>
          <th class="num">Error (m)</th>
        </tr>
      </thead>
      <tbody>
        ${checkedAccuracy
          .map(
            (r) => `
          <tr>
            <td>${escapeHtml(r.detectionLabel)}</td>
            <td class="mono">${r.estimatedLat.toFixed(6)}, ${r.estimatedLon.toFixed(6)}</td>
            <td class="mono">${escapeHtml(r.trueLat)}, ${escapeHtml(r.trueLon)}</td>
            <td class="num">${r.errorMeters!.toFixed(2)} m</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>
    <p style="font-size:13px;"><strong>Measured Mean Error:</strong> ${
      meanErrorMeters !== null ? `${meanErrorMeters.toFixed(2)} m` : 'N/A'
    } across ${checkedAccuracy.length} checked detection(s).</p>`
      : '';

  const videoSection =
    videoFrameCount > 0
      ? `
    <div class="notice">
      <strong>Video Sampling Notice:</strong> Analysed as sampled frames, not continuous video tracking. Processed ${videoFrameCount} frame(s)${
        videoIntervalSec ? ` at ${videoIntervalSec}s intervals` : ''
      }.
    </div>`
      : '';

  const comparisonSection = comparison
    ? `
    <h2>5. Before / After Change Comparison (${escapeHtml(comparison.label)})</h2>
    <div class="notice">
      <strong>${escapeHtml(comparison.label)}:</strong> Comparing <code>${escapeHtml(comparison.beforeFileName)}</code> → <code>${escapeHtml(comparison.afterFileName)}</code>
    </div>
    <p style="font-size:13px;">${escapeHtml(comparison.summary)}</p>
    ${
      comparison.changeCategories.length > 0
        ? `<table>
      <thead>
        <tr>
          <th>Area / Feature</th>
          <th>Change Type</th>
          <th>Observed Difference</th>
          <th class="num">Confidence</th>
        </tr>
      </thead>
      <tbody>
        ${comparison.changeCategories
          .map(
            (c) => `
          <tr>
            <td><strong>${escapeHtml(c.areaOrFeature)}</strong></td>
            <td>${escapeHtml(c.changeType)}</td>
            <td>${escapeHtml(c.description)}</td>
            <td class="num">${c.confidence}%</td>
          </tr>`
          )
          .join('')}
      </tbody>
    </table>`
        : ''
    }`
    : '';

  const facilitySection = `
    <h2>6. Geospatial Facility Context (User-Supplied Only)</h2>
    ${
      facilities.length === 0
        ? '<p style="font-size:13px;"><strong>No facility data provided.</strong> Hospitals, shelters, and roads are never fabricated.</p>'
        : `
        <p style="font-size:13px;">Loaded ${facilities.length} user-supplied facility record(s). Nearest-facility Haversine matches (${nearestMatches.length}):</p>
        <table>
          <thead>
            <tr>
              <th>Detection</th>
              <th>Nearest Facility</th>
              <th>Type</th>
              <th class="num">Distance (m)</th>
            </tr>
          </thead>
          <tbody>
            ${
              nearestMatches.length > 0
                ? nearestMatches
                    .map(
                      (m) => `
                <tr>
                  <td>${escapeHtml(m.detectionLabel)}</td>
                  <td>${escapeHtml(m.facility.name)}</td>
                  <td>${escapeHtml(m.facility.type)}</td>
                  <td class="num">${m.distanceMeters} m</td>
                </tr>`
                    )
                    .join('')
                : '<tr><td colspan="4">Detections lack coordinates (Location not provided).</td></tr>'
            }
          </tbody>
        </table>`
    }`;

  const pipelineSection = `
    <h2>7. Agentic Assessment Pipeline Summary</h2>
    <table>
      <thead>
        <tr>
          <th>Agent Step</th>
          <th>Inputs</th>
          <th>Outputs</th>
          <th>Reasoning Note</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td><strong>1. Detection Agent</strong></td>
          <td>${videoFrameCount > 0 ? `${videoFrameCount} sampled frames` : escapeHtml(metadata.fileName)}</td>
          <td>${detections.length} detection group(s)</td>
          <td>Localized visible people, vehicles, buildings, and hazard regions without fabricating unseen objects.</td>
        </tr>
        <tr>
          <td><strong>2. Damage Assessment Agent</strong></td>
          <td>${detections.length} observations &amp; visual context</td>
          <td>${escapeHtml(assessment.overallSeverity)} (${assessment.severityConfidence}% conf.)</td>
          <td>${escapeHtml(assessment.severitySummary)}</td>
        </tr>
        <tr>
          <td><strong>3. Geospatial Context Agent</strong></td>
          <td>${geoLocation ? escapeHtml(geoLocation.source) : 'No EXIF GNSS position (GPS / NavIC / other)'} · ${facilities.length > 0 ? `${facilities.length} facilities` : 'No facility data provided'}</td>
          <td>${geotaggedCount} approx. georeferenced · ${nearestMatches.length} facility matches</td>
          <td>Uses top-down camera geometry when drone metadata is provided; otherwise preserves "Location not provided".</td>
        </tr>
        <tr>
          <td><strong>4. Response Planning Agent</strong></td>
          <td>Severity, detections &amp; spatial proximity</td>
          <td>${rankedRecommendations.length} ranked recommendations</td>
          <td>Ranks life-safety actions with explicit evidence links pending human verification.</td>
        </tr>
      </tbody>
    </table>`;

  const limitationsList = assessment.limitations
    .map((lim) => `<li>${escapeHtml(lim)}</li>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <title>DisasterLens AI Assessment Report — ${escapeHtml(assessment.disasterType)}</title>
  <style>
    body { font-family: "Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; color: #0B1F3A; margin: 0; padding: 32px; background: #ffffff; line-height: 1.5; }
    .container { max-width: 1020px; margin: 0 auto; }
    .header { border-bottom: 3px solid #0B1F3A; padding-bottom: 16px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    .brand { font-size: 22px; font-weight: 700; color: #0B1F3A; margin: 0; }
    .subtitle { font-size: 13px; color: #475569; margin: 4px 0 0; }
    .meta-right { text-align: right; font-size: 12px; color: #475569; }
    .notice { background: #fffbeb; border: 1px solid #fcd34d; color: #78350f; padding: 12px 16px; border-radius: 8px; font-size: 13px; margin-bottom: 16px; }
    .verified { background: #f0fdfa; border: 1px solid #5eead4; color: #134e4a; padding: 12px 16px; border-radius: 8px; font-size: 13px; margin-bottom: 16px; }
    .grid-2 { display: grid; grid-template-columns: 1.2fr 1fr; gap: 20px; margin-bottom: 24px; align-items: start; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 16px; background: #F6F8FB; }
    .img-frame { width: 100%; border-radius: 8px; border: 1px solid #cbd5e1; max-height: 320px; object-fit: cover; }
    h2 { font-size: 16px; color: #0B1F3A; border-bottom: 1px solid #e2e8f0; padding-bottom: 6px; margin: 28px 0 12px; }
    h4 { margin: 6px 0; font-size: 15px; color: #0B1F3A; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-bottom: 16px; }
    th { background: #0B1F3A; color: #ffffff; text-align: left; padding: 8px 10px; font-weight: 600; }
    td { border-bottom: 1px solid #e2e8f0; padding: 8px 10px; vertical-align: top; }
    .num { text-align: right; font-variant-numeric: tabular-nums; }
    .mono { font-variant-numeric: tabular-nums; font-size: 11px; }
    .rec-card { border: 1px solid #cbd5e1; border-radius: 8px; padding: 14px; margin-bottom: 12px; page-break-inside: avoid; }
    .rec-header { display: flex; justify-content: space-between; font-size: 12px; font-weight: 600; color: #0F766E; margin-bottom: 4px; }
    .rec-review { color: #334155; }
    .meta { font-size: 12px; color: #475569; margin: 2px 0 8px; }
    ul { margin: 8px 0; padding-left: 20px; font-size: 13px; color: #334155; }
    .footer { margin-top: 32px; border-top: 1px solid #cbd5e1; padding-top: 12px; font-size: 11px; color: #475569; }
    @page { margin: 14mm; size: auto; }
    @media print {
      body { padding: 0; background: #ffffff; }
      thead { display: table-header-group; }
      tr, .rec-card, .box { break-inside: avoid; page-break-inside: avoid; }
    }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <h1 class="brand">DisasterLens AI — Post-Mission Assessment Report</h1>
        <p class="subtitle">${escapeHtml(assessment.disasterType)} · Overall Severity: ${escapeHtml(assessment.overallSeverity)} (${assessment.severityConfidence}% confidence)</p>
      </div>
      <div class="meta-right">
        <div>Generated: ${escapeHtml(generatedTimestamp)}</div>
        <div>Source: ${assessment.analysisSource === 'gemini-vision' ? `Gemini Vision (${escapeHtml(assessment.modelUsed || 'gemini-4-hydrogen')})` : 'Demonstration Baseline'}</div>
        <div>File: ${escapeHtml(metadata.fileName)}</div>
      </div>
    </div>

    <div class="${locationClass}">
      <strong>GNSS Positioning Provenance:</strong> ${locationText}
    </div>

    <div class="box" style="margin-bottom:16px; font-size:13px;">
      <strong>Positioning source (as reported by the device):</strong> ${escapeHtml(declaredSource)}<br/>
      <span style="color:#475569;">Positioning source is user-declared. The app cannot verify which satellite system produced the coordinates.</span>
    </div>

    ${videoSection}

    ${
      geotaggedCount > 0 && droneMetadata
        ? `<div class="notice"><strong>Approximate Georeferencing (${geotaggedCount} detection(s)):</strong> ${escapeHtml(APPROXIMATE_GEOREF_LABEL)}. Drone telemetry entered: Lat ${escapeHtml(droneMetadata.latitude)}, Lon ${escapeHtml(droneMetadata.longitude)}, Alt ${escapeHtml(droneMetadata.altitudeMeters)}m, Heading ${escapeHtml(droneMetadata.headingDegrees || '0')}°, Focal ${escapeHtml(droneMetadata.focalLengthMm)}mm, Sensor ${escapeHtml(droneMetadata.sensorWidthMm)}mm.</div>`
        : ''
    }

    <div class="grid-2">
      <div>
        ${safeImageUrl ? `<img src="${escapeHtml(safeImageUrl)}" alt="Analyzed disaster imagery" class="img-frame" />` : '<div class="box">Image preview unavailable</div>'}
      </div>
      <div class="box">
        <h4 style="margin-top:0;">Executive Situation Summary</h4>
        <p style="font-size:13px;">${escapeHtml(assessment.severitySummary)}</p>
        <p style="font-size:13px;"><strong>Affected Footprint:</strong> ${escapeHtml(assessment.affectedAreaSummary)}</p>
        <p style="font-size:13px; margin-bottom:0;"><strong>Visual Observations:</strong> ${escapeHtml(assessment.imageObservations)}</p>
      </div>
    </div>

    <h2>1. Detection Records (${detections.length} records)</h2>
    <table>
      <thead>
        <tr>
          <th>Observation</th>
          <th>Class</th>
          <th class="num">Count</th>
          <th class="num">Conf.</th>
          <th>Operator review</th>
          <th>Bounding Box</th>
          <th>Location &amp; Positioning Source</th>
          <th>Source &amp; Timestamp</th>
        </tr>
      </thead>
      <tbody>
        ${objectRows || '<tr><td colspan="8">No objects detected.</td></tr>'}
      </tbody>
    </table>

    <h2>2. Infrastructure &amp; Damage Categorisation</h2>
    <table>
      <thead>
        <tr>
          <th>Infrastructure Category</th>
          <th>Status</th>
          <th>Affected Extent</th>
          <th>Evidence Explanation</th>
          <th class="num">Confidence</th>
        </tr>
      </thead>
      <tbody>
        ${infraRows || '<tr><td colspan="5">No infrastructure observations recorded.</td></tr>'}
      </tbody>
    </table>

    <h2>3. Ranked Recommendations (Subject to Human Review)</h2>
    ${recRows}

    ${accuracySection}
    ${comparisonSection}
    ${facilitySection}
    ${pipelineSection}

    <h2>8. Analytical Limitations &amp; Verification Notes</h2>
    <ul>${limitationsList}</ul>

    <div class="footer">
      Reference links to ISRO Bhuvan, MOSDAC and ISRO disaster management. Not affiliated with ISRO. No live ISRO data used. All AI-generated observations, approximate georeferences, before/after estimates, and response recommendations must be verified by qualified personnel prior to deployment.
    </div>
  </div>
</body>
</html>`;
}

export function triggerFileDownload(content: string, fileName: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
