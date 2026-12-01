# DisasterLens AI

**DisasterLens AI** is an emergency reconnaissance and disaster assessment decision-support application built with React, TypeScript, Tailwind CSS, Express, Leaflet, and the Gemini API (`@google/genai`).

It enables emergency response teams to inspect flood and disaster imagery or sampled short video frames, detect visible people, vehicles, buildings, and flood regions, compute optional top-down drone georeferences from EXIF GNSS position (GPS / NavIC / other) metadata, evaluate Haversine positional accuracy against ground truth, compare before/after imagery, consult static Chennai & India helpline reference directories, import user-supplied hospital/shelter/road context, and export structured reports, GeoJSON, and CSV files.

---

## Navigation & Tab Structure

DisasterLens AI organizes all workflows into 11 accessible top tabs (`role="tablist"` with Left/Right/Home/End keyboard navigation, visible focus outlines, active text/underline indicators, and horizontal scrolling on mobile phones that brings the active tab into view). Switching tabs preserves all uploaded images/videos, detections, drone metadata, accuracy checks, facilities, before/after comparisons, and reports. A pinned **Emergency? Call 112** button remains visible on every tab.

1. **Overview**: Summary KPI cards (Affected Footprint, Detected Objects, Damage Severity, Response Recommendations) and explicit mode badge (`"Demo data"` or `"Your upload"`).
2. **Analyse**: Image/video upload & frame sampling, demonstration scenarios, bounding-box overlays, Drone Metadata form, GNSS positioning source dropdown, detected objects/damage breakdown, and a **Go to Report** shortcut after analysis completes.
3. **Map**: Interactive Leaflet hazard map and user-supplied facility GeoJSON/CSV import.
4. **Compare**: Before / After pre-event and post-event visual change comparison (`"AI-estimated, not verified"`).
5. **Agent Pipeline**: Transparent 4-step pipeline (`Detection Agent → Damage Assessment Agent → Geospatial Context Agent → Response Planning Agent`) and ranked, human-reviewed response recommendations.
6. **Accuracy**: Haversine positional accuracy check tool against ground-truth coordinates.
7. **Report**: Inline post-mission report preview with HTML, print/PDF, JSON, GeoJSON, and CSV downloads.
8. **Chennai**: Chennai Leaflet map centered on `13.0827, 80.2707`, Chennai tap-to-call helplines (`1913`, `1070`, `1077`), static Chennai flood context card, external official portals, image analysis, and user-uploaded Chennai hospital/shelter data.
9. **Helplines**: India emergency tap-to-call reference directory (`112`, `100`, `101`, `102`, `108`, `1078`, `1091`, `1098`).
10. **ISRO Hub**: Reference directory links to ISRO Bhuvan, MOSDAC, and ISRO Disaster Management Support.
11. **About**: How DisasterLens AI works, technical limitations, and all honesty disclosures.

---

## Key Capabilities

1. **AI Vision Detection & Damage Categorisation (`/api/analyze`)**:
   - Analyzes JPEG, PNG, and WebP disaster imagery using Gemini Vision (`gemini-4-hydrogen`) with strict server-side API key isolation, MIME + magic-byte validation, and bounding-box (`box2d`) localization.
   - Categorizes infrastructure impact (buildings, roadways, vehicles, drainage/utilities) with explainable observations, confidence scores, and accessible icon + text severity labels.
2. **Detection Records Export (`Download GeoJSON`, `Download CSV`)**:
   - Every detection stores normalized `objectClass` (`person`, `vehicle`, `building`, `affected area`), `box2d`, `confidence`, `timestamp`, `sourceFileName`, user-declared `positioningSource`, and `location` (or `"Location not provided"`).
   - **GeoJSON export** includes **only** detections with real or drone-estimated coordinates (excluding `"Location not provided"` and simulated demo locations).
   - **CSV export** includes all detections with `positioning_source` and spreadsheet formula-injection escaping.
3. **Optional Top-Down Drone Georeferencing & GNSS Source Declaration**:
   - Prefills GNSS position (GPS / NavIC / other) latitude, longitude, altitude (m), heading (°), focal length (mm), and image dimensions from EXIF metadata when available.
   - Includes an optional **"Positioning source (as reported by the device)"** dropdown (`Unknown` default, `GPS`, `NavIC`, `Multi-constellation`) included in GeoJSON, CSV, and reports, accompanied by: *"Positioning source is user-declared. The app cannot verify which satellite system produced the coordinates."*
   - Estimates each bounding box center's ground coordinates via nadir pinhole camera geometry and explicitly labels outputs: *"Approximate estimate, assumes camera pointing straight down, not survey-grade"*. Missing metadata outputs *"Location not provided"* and is never fabricated.
4. **Accuracy Check Tool**:
   - Lets operators enter known true coordinates for georeferenced detections and calculates per-detection **Haversine error (m)** and **mean error (m)** without assuming unverified accuracy targets.
5. **Sampled Video Analysis (MP4 / WebM, max 30 MB)**:
   - Samples 1 frame every *N* seconds (user-selectable, capped at 10 frames) in the browser via `<video>` + `<canvas>`, analyzes each frame sequentially, tags detections with video timestamps, displays an annotated frame gallery, and states: *"Analysed as sampled frames, not continuous video tracking."*
6. **Before / After Change Comparison (`/api/compare`)**:
   - Compares uploaded pre-event and post-event images via Gemini Vision to highlight new flooding, structural damage, debris, or unchanged areas, explicitly labeled *"AI-estimated, not verified"*.
7. **4-Step Agentic Pipeline View**:
   - Displays transparent inputs, outputs, and reasoning across **Detection Agent → Damage Assessment Agent → Geospatial Context Agent → Response Planning Agent**.
8. **User-Supplied Geospatial Facility Context**:
   - Imports user-provided GeoJSON or CSV lists of hospitals, shelters, and roads to compute Haversine nearest-facility distances for georeferenced detections. Displays *"No facility data provided"* when empty and never invents facilities.
9. **Chennai Regional Workspace (`Chennai` tab)**:
   - Interactive Leaflet map centered on Chennai (`13.0827, 80.2707`), tap-to-call Chennai reference helplines (`1913`, `1070`, `1077`), a static **Chennai flood context** background card (*"General reference, not live data, not an official risk map."*), external official portal links (TNSDMA, Greater Chennai Corporation, IMD Chennai), `"Analyse a Chennai image"` flow, and user-uploaded Chennai hospitals/shelters GeoJSON/CSV import.
10. **Emergency Helplines (`Helplines` tab & pinned `Emergency? Call 112` button)**:
    - Tap-to-call (`tel:`) reference numbers for India (`112`, `100`, `101`, `102`, `108`, `1078`, `1091`, `1098`) and a pinned **Emergency? Call 112** button visible across all tabs.
11. **ISRO Hub & Post-Mission Report (`ISRO Hub` & `Report` tabs)**:
    - Curated external reference links for ISRO Bhuvan, MOSDAC, and ISRO Disaster Management Support, plus inline report preview, **Print / Save as PDF** (`window.print()` with `@media print` stylesheet), HTML, JSON, GeoJSON, and CSV exports.
12. **Operator Workflow, Filters, Review & Session Safeguards**:
    - **Progress, Loading & Retry**: Live progress labels (`"Analysing image…"`, `"Analysing frame X of Y…"`), disabled Analyse/upload triggers while running, and plain-language errors with a **Retry** button (never exposing raw stack traces or keys).
    - **Permanent Mode Badge & Empty States**: `"Demo data"` or `"Your upload"` badge visible on every tab, plus clear instructions on empty tabs.
    - **New Mission Reset**: **"New mission"** button in the top bar clears uploads, detections, results, and reports after an accessible confirmation dialog.
    - **Client-Side Image Compression & EXIF Preservation**: Reads EXIF GNSS and drone metadata from the original file first, then resizes imagery in-browser to max `1600 px` on the longest side (`JPEG ~0.85` quality) and displays original vs. compressed size.
    - **In-Memory Result Caching**: Caches analysis results in browser session memory by file name, original size, and content hash so re-opening the same file skips redundant API calls.
    - **Detection Filters & Operator Review**: Filter detections by normalized class (`person`, `vehicle`, `building`, `affected area`), confidence slider (`0–100%`), toggle bounding boxes, optionally check **"Export filtered"** for GeoJSON/CSV exports, and mark per-detection **Operator review** status (`Confirmed`, `Rejected`, `Unreviewed`) included across the table, GeoJSON, CSV, and reports.
    - **Server Protection**: Express applies Helmet security headers, JSON body limits, and a per-IP rate limit of `10 requests/minute` on `/api/analyze` and `/api/compare` with HTTP `429` messages.

---

## Setup & Running Locally

### Prerequisites
- Node.js 20+
- A Gemini API key set via environment variable `GEMINI_API_KEY` (or AI Studio **Settings → Secrets**).

### Commands

```bash
# Install dependencies
npm install

# Run development server (Express + Vite middleware on port 3000)
npm run dev

# Typecheck
npm run lint

# Run Vitest unit tests
npm test

# Build production frontend bundle
npm run build

# Start production server
npm start
```

---

## Privacy & Limitations

- **Privacy Notice**: *Uploaded images are sent to the Gemini API for analysis. This app does not store uploads on a server. Results stay in your browser session.*
1. **Static Emergency Helplines**: All national (`112`, `100`, `101`, `102`, `108`, `1078`, `1091`, `1098`) and Chennai (`1913`, `1070`, `1077`) helpline numbers are static reference entries. This application does not place calls or send alerts; verify numbers on official government websites before relying on them.
2. **Unverified Positioning Constellation Source**: EXIF coordinate tags do not reliably prove whether a receiver used GPS, NavIC, GLONASS, Galileo, or multi-constellation positioning. The positioning source field (`Unknown` by default) is strictly user-declared and cannot be cryptographically or hardware-verified by the app.
3. **Nadir Flat-Earth Camera Assumption**: Approximate georeferencing assumes a straight-down (nadir) camera with zero pitch/roll tilt, flat terrain (no Digital Elevation Model / orthorectification), and zero lens distortion. Results are **not survey-grade**.
4. **Sampled-Frame Video Processing**: Video uploads are processed as discrete still frames sampled every *N* seconds (max 10 frames) rather than continuous multi-object tracking across frames.
5. **Unverified AI Vision & Change Detection**: Single-frame detections, damage classifications, and before/after comparisons are **AI-estimated and not verified** and require human operator verification before field dispatch.
6. **Static Regional & Satellite References**:
   - The **Chennai flood context** card is general historical background only—not live water-level telemetry and not an official risk map.
   - Nearest-facility distances are straight-line Haversine distances on user-supplied data only (never invented).
   - Reference links to ISRO Bhuvan, MOSDAC and ISRO disaster management. Not affiliated with ISRO. No live ISRO data used.
