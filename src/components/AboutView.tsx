import React from 'react';
import { AlertTriangle, Compass, Info, Layers, ShieldCheck } from 'lucide-react';

export const AboutView: React.FC = () => {
  return (
    <div className="space-y-6">
      <section
        aria-label="About DisasterLens AI"
        className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4"
      >
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-lg bg-[#0B1F3A] text-white shrink-0">
            <Info className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-2xl font-bold tracking-tight text-[#0B1F3A]">
              About DisasterLens AI
            </h1>
            <p className="text-sm text-slate-700 leading-relaxed max-w-4xl">
              DisasterLens AI is an emergency reconnaissance and disaster assessment decision-support interface designed to help response teams inspect disaster photographs or sampled video frames, map available coordinates, compare pre- and post-event imagery, and export structured post-mission reports.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="How DisasterLens AI works"
        className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <Layers className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-[#0B1F3A]">How It Works</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm text-slate-700 leading-relaxed">
          <div className="p-4 rounded-lg bg-[#F6F8FB] border border-slate-200 space-y-1.5">
            <h3 className="font-semibold text-[#0B1F3A]">1. Imagery &amp; Video Sampling</h3>
            <p>
              Upload JPEG, PNG, or WebP imagery, or short MP4/WebM videos (up to 30 MB). Videos are sampled in-browser into discrete still frames every N seconds (max 10 frames) and analyzed frame by frame.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F6F8FB] border border-slate-200 space-y-1.5">
            <h3 className="font-semibold text-[#0B1F3A]">2. AI Vision &amp; 4-Step Pipeline</h3>
            <p>
              Server-side Gemini Vision detects visible people, vehicles, buildings, flood regions, and hazards with bounding boxes, feeding an explainable 4-step pipeline and human-reviewed response recommendations.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F6F8FB] border border-slate-200 space-y-1.5">
            <h3 className="font-semibold text-[#0B1F3A]">3. EXIF GNSS &amp; Drone Geometry</h3>
            <p>
              Available EXIF GNSS position (GPS / NavIC / other), altitude, heading, focal length, and image dimensions prefill optional top-down nadir camera geometry estimates and Haversine accuracy checks.
            </p>
          </div>
          <div className="p-4 rounded-lg bg-[#F6F8FB] border border-slate-200 space-y-1.5">
            <h3 className="font-semibold text-[#0B1F3A]">4. Facility Context &amp; Exports</h3>
            <p>
              Import your own GeoJSON or CSV of hospitals, shelters, and roads to calculate nearest-facility distances, and export HTML, print/PDF, JSON, GeoJSON, and CSV mission files.
            </p>
          </div>
        </div>
      </section>

      <section
        aria-label="Limitations and honesty notes"
        className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5">
          <AlertTriangle className="w-5 h-5 text-[#B45309] shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-[#0B1F3A]">
            Limitations &amp; Honesty Notes
          </h2>
        </div>

        <ul className="space-y-3 text-sm text-slate-700 leading-relaxed">
          <li className="p-3.5 rounded-lg bg-amber-50 border border-amber-300 text-amber-950">
            <strong className="font-semibold text-[#92400E]">AI Vision &amp; Change Comparison: </strong>
            All AI detections, damage assessments, and before/after change comparisons are advisory and explicitly labeled &ldquo;AI-estimated, not verified&rdquo;. They require human operator review before field dispatch.
          </li>
          <li className="p-3.5 rounded-lg bg-[#F6F8FB] border border-slate-200">
            <strong className="font-semibold text-[#0B1F3A]">Demo Data vs. Your Upload: </strong>
            Demonstration scenarios use simulated reference coordinates labeled clearly as Demo data. Uploaded imagery without embedded EXIF coordinates reports &ldquo;Location not provided&rdquo; and coordinates are never fabricated.
          </li>
          <li className="p-3.5 rounded-lg bg-[#F6F8FB] border border-slate-200">
            <strong className="font-semibold text-[#0B1F3A]">GNSS Positioning Source: </strong>
            Positioning source is user-declared (defaults to Unknown). The app cannot verify which satellite constellation (GPS, NavIC, or other) produced the coordinates.
          </li>
          <li className="p-3.5 rounded-lg bg-[#F6F8FB] border border-slate-200">
            <strong className="font-semibold text-[#0B1F3A]">Drone Georeferencing Assumption: </strong>
            Approximate estimate, assumes camera pointing straight down, not survey-grade. Flat terrain, zero roll/pitch tilt, and zero lens distortion are assumed.
          </li>
          <li className="p-3.5 rounded-lg bg-[#F6F8FB] border border-slate-200">
            <strong className="font-semibold text-[#0B1F3A]">Video Sampling: </strong>
            Uploaded videos are analysed as sampled frames, not continuous video tracking.
          </li>
          <li className="p-3.5 rounded-lg bg-[#F6F8FB] border border-slate-200">
            <strong className="font-semibold text-[#0B1F3A]">Facilities &amp; Regional References: </strong>
            Hospitals, shelters, and roads are never invented; when none are imported, the app states &ldquo;No facility data provided&rdquo;. Chennai flood context is general historical reference only, not live data and not an official risk map.
          </li>
          <li className="p-3.5 rounded-lg bg-[#F6F8FB] border border-slate-200">
            <strong className="font-semibold text-[#0B1F3A]">Emergency Helplines &amp; ISRO Links: </strong>
            Helpline numbers are for reference—verify on official government sites before relying on them; this app does not place calls or alerts. Reference links to ISRO Bhuvan, MOSDAC and ISRO disaster management are external links only; not affiliated with ISRO and no live ISRO data used.
          </li>
        </ul>

        <div className="pt-2 flex items-center gap-2 text-sm text-slate-700">
          <ShieldCheck className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
          <span>
            API keys remain server-side in Express (`/api/analyze`, `/api/compare`) and are never exposed to the browser.
          </span>
        </div>
        <div className="flex items-center gap-2 text-sm text-slate-700">
          <Compass className="w-4 h-4 text-[#0F766E] shrink-0" aria-hidden="true" />
          <span>
            All navigation tabs preserve your uploaded imagery, video frames, detections, drone parameters, accuracy checks, facilities, and reports across tab switches.
          </span>
        </div>
      </section>

      <section
        aria-label="Data handling and privacy notice"
        className="bg-white border border-slate-200 rounded-xl shadow-sm p-6 space-y-2.5"
      >
        <div className="flex items-center gap-2.5">
          <ShieldCheck className="w-5 h-5 text-[#0F766E] shrink-0" aria-hidden="true" />
          <h2 className="text-lg font-semibold text-[#0B1F3A]">
            Privacy &amp; Session Data Handling
          </h2>
        </div>
        <p className="text-sm text-slate-800 leading-relaxed bg-[#F6F8FB] border border-slate-200 rounded-lg p-4">
          Uploaded images are sent to the Gemini API for analysis. This app does not store uploads on a server. Results stay in your browser session.
        </p>
      </section>
    </div>
  );
};
