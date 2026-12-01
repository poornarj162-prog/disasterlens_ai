import React, { useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  Check,
  Flag,
  Info,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  DetectedObject,
  DisasterAssessment,
  EmergencyRecommendation,
  HumanReviewStatus,
  NearestFacilityMatch,
} from '../types/assessment';
import { hasRealDetectionLocation } from '../utils/detectionExport';

interface ResponseRecommendationsProps {
  assessment: DisasterAssessment | null;
  detections: DetectedObject[];
  nearestMatches: NearestFacilityMatch[];
  hasFacilityData: boolean;
  isAnalyzing: boolean;
  onUpdateReview: (
    recId: string,
    status: HumanReviewStatus,
    note?: string
  ) => void;
}

function getPriorityVisual(priority: EmergencyRecommendation['priority']): {
  textColor: string;
  icon: React.ReactNode;
} {
  switch (priority) {
    case 'P1 - Immediate':
      return {
        textColor: 'text-[#B91C1C]',
        icon: <AlertOctagon className="w-3.5 h-3.5 text-[#B91C1C] shrink-0" aria-hidden="true" />,
      };
    case 'P2 - Urgent':
      return {
        textColor: 'text-[#B45309]',
        icon: <AlertTriangle className="w-3.5 h-3.5 text-[#B45309] shrink-0" aria-hidden="true" />,
      };
    default:
      return {
        textColor: 'text-[#0F766E]',
        icon: <Info className="w-3.5 h-3.5 text-[#0F766E] shrink-0" aria-hidden="true" />,
      };
  }
}

function getPriorityRankWeight(priority: EmergencyRecommendation['priority']): number {
  switch (priority) {
    case 'P1 - Immediate':
      return 1;
    case 'P2 - Urgent':
      return 2;
    default:
      return 3;
  }
}

export const ResponseRecommendations: React.FC<ResponseRecommendationsProps> = ({
  assessment,
  detections,
  nearestMatches,
  hasFacilityData,
  isAnalyzing,
  onUpdateReview,
}) => {
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [draftNote, setDraftNote] = useState<string>('');

  const handleOpenNote = (rec: EmergencyRecommendation) => {
    setEditingNoteId(rec.id);
    setDraftNote(rec.operatorNote ?? '');
  };

  const handleSaveNote = (rec: EmergencyRecommendation) => {
    onUpdateReview(rec.id, rec.reviewStatus, draftNote.trim());
    setEditingNoteId(null);
  };

  const rankedRecommendations = assessment
    ? [...assessment.recommendations].sort(
        (a, b) => getPriorityRankWeight(a.priority) - getPriorityRankWeight(b.priority)
      )
    : [];

  return (
    <section
      id="response"
      aria-label="Ranked emergency response recommendations"
      className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden"
    >
      <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-[#0B1F3A]">
            Ranked High-Priority Locations &amp; Response Plan
          </h2>
          <p className="text-sm text-slate-700 mt-0.5">
            Prioritised operational actions ranked by urgency, linked directly to detections and user-supplied facility proximity · Subject to human commander review.
          </p>
        </div>

        <div className="flex items-center gap-2 text-sm font-medium text-slate-700">
          <ShieldCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
          <span>Human-in-the-Loop Verification Active</span>
        </div>
      </div>

      {isAnalyzing ? (
        <div className="p-5 grid grid-cols-1 lg:grid-cols-2 gap-4">
          {[1, 2].map((i) => (
            <div key={i} className="h-44 bg-slate-100 rounded-lg animate-pulse" />
          ))}
        </div>
      ) : rankedRecommendations.length === 0 ? (
        <div className="p-8 text-center text-sm text-slate-700">
          Upload an image in Analyse to begin. Ranked emergency response recommendations will appear here once analysis finishes.
        </div>
      ) : (
        <div className="divide-y divide-slate-200">
          {rankedRecommendations.map((rec, idx) => {
            const isApproved = rec.reviewStatus === 'Approved';
            const isFlagged = rec.reviewStatus === 'Flagged';
            const isDismissed = rec.reviewStatus === 'Dismissed';
            const priorityVisual = getPriorityVisual(rec.priority);

            const linkedDets = detections.filter((d) =>
              rec.linkedObservations.some(
                (obs) =>
                  d.label.toLowerCase().includes(obs.toLowerCase()) ||
                  obs.toLowerCase().includes(d.label.toLowerCase())
              )
            );

            const firstGeotagged = linkedDets.find(hasRealDetectionLocation);
            const nearestForRec = firstGeotagged
              ? nearestMatches.find((m) => m.detectionId === firstGeotagged.id)
              : undefined;

            return (
              <article
                key={rec.id}
                className={`p-5 transition-colors ${
                  isDismissed ? 'bg-[#F6F8FB] opacity-80' : 'bg-white'
                }`}
              >
                <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
                  <div className="space-y-2 max-w-4xl">
                    {/* Priority + Icon + Metadata Line */}
                    <div className="flex flex-wrap items-center gap-2 text-sm">
                      <span className="tabular-nums font-bold text-[#0B1F3A]">
                        Rank #{idx + 1}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className={`inline-flex items-center gap-1 font-semibold ${priorityVisual.textColor}`}>
                        {priorityVisual.icon}
                        {rec.priority}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="font-medium text-slate-700">
                        Unit: {rec.unitType}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span
                        className={`font-semibold ${
                          isApproved
                            ? 'text-[#0F766E]'
                            : isFlagged
                              ? 'text-[#B45309]'
                              : isDismissed
                                ? 'text-slate-700'
                                : 'text-slate-700'
                        }`}
                      >
                        Review Status: {rec.reviewStatus}
                      </span>
                    </div>

                    <h3 className="text-base font-semibold text-[#0B1F3A]">
                      {rec.title}
                    </h3>

                    <p className="text-sm text-slate-700 leading-relaxed">
                      {rec.actionSteps}
                    </p>

                    <div className="pt-1 text-sm text-slate-700 leading-relaxed space-y-1">
                      <div>
                        <strong className="font-semibold text-[#0B1F3A]">
                          Why:{' '}
                        </strong>
                        {rec.rationale}
                      </div>

                      <div>
                        <strong className="font-semibold text-[#0B1F3A]">
                          Based on Detections:{' '}
                        </strong>
                        {linkedDets.length > 0
                          ? linkedDets
                              .map(
                                (d) =>
                                  `${d.label} (${d.objectClass ?? d.category}, ${d.confidence}%${
                                    typeof d.videoTimestampSec === 'number'
                                      ? ` @ ${d.videoTimestampSec.toFixed(1)}s`
                                      : ''
                                  })`
                              )
                              .join(' · ')
                          : rec.linkedObservations.length > 0
                            ? rec.linkedObservations.join(', ')
                            : 'Scene-level assessment'}
                      </div>

                      <div className="tabular-nums text-sm text-slate-700">
                        Location:{' '}
                        {firstGeotagged
                          ? `${(firstGeotagged.location as { latitude: number }).latitude.toFixed(5)}, ${(firstGeotagged.location as { longitude: number }).longitude.toFixed(5)} (Approx. drone estimate)`
                          : 'Location not provided'}{' '}
                        · Nearest Facility:{' '}
                        {!hasFacilityData
                          ? 'No facility data provided'
                          : nearestForRec
                            ? `${nearestForRec.facility.name} (${nearestForRec.distanceMeters}m)`
                            : 'Requires georeferenced detection'}
                      </div>
                    </div>

                    {rec.operatorNote && editingNoteId !== rec.id && (
                      <div className="pt-1 text-sm text-[#0B1F3A] bg-[#F6F8FB] border border-slate-200 rounded-lg px-3 py-2">
                        <strong className="font-semibold">Operator Note: </strong>
                        {rec.operatorNote}
                      </div>
                    )}

                    {editingNoteId === rec.id && (
                      <div className="pt-2 flex flex-wrap items-center gap-2">
                        <input
                          type="text"
                          value={draftNote}
                          onChange={(e) => setDraftNote(e.target.value)}
                          placeholder="Add commander verification or dispatch note..."
                          className="flex-1 min-w-[240px] px-3 py-2 text-sm border border-slate-300 rounded-lg"
                        />
                        <button
                          type="button"
                          onClick={() => handleSaveNote(rec)}
                          className="px-3.5 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59]"
                        >
                          Save Note
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingNoteId(null)}
                          className="px-3.5 py-2 text-sm font-medium rounded-lg border border-slate-300 text-[#0B1F3A] hover:bg-slate-50"
                        >
                          Cancel
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Interactive Human Review Controls */}
                  <div className="flex flex-wrap lg:flex-col items-start lg:items-end gap-2 shrink-0">
                    <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateReview(
                            rec.id,
                            isApproved ? 'Pending Review' : 'Approved',
                            rec.operatorNote
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          isApproved
                            ? 'bg-[#0F766E] text-white'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Check className="w-4 h-4" aria-hidden="true" />
                        Approve
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateReview(
                            rec.id,
                            isFlagged ? 'Pending Review' : 'Flagged',
                            rec.operatorNote
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          isFlagged
                            ? 'bg-[#B45309] text-white'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <Flag className="w-4 h-4" aria-hidden="true" />
                        Verify
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          onUpdateReview(
                            rec.id,
                            isDismissed ? 'Pending Review' : 'Dismissed',
                            rec.operatorNote
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-sm font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 ${
                          isDismissed
                            ? 'bg-[#0B1F3A] text-white'
                            : 'text-slate-700 hover:bg-white'
                        }`}
                      >
                        <X className="w-4 h-4" aria-hidden="true" />
                        Dismiss
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleOpenNote(rec)}
                      className="text-sm font-medium text-slate-700 hover:text-[#0B1F3A] underline-offset-2 hover:underline"
                    >
                      {rec.operatorNote ? 'Edit Operator Note' : 'Add Operator Note'}
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
};
