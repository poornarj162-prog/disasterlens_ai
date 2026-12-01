import React, { useEffect, useRef } from 'react';
import { PhoneCall, RotateCcw } from 'lucide-react';
import { AppTab } from '../types/assessment';

export type { AppTab };

export const APP_TABS: Array<{ id: AppTab; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'analyse', label: 'Analyse' },
  { id: 'map', label: 'Map' },
  { id: 'compare', label: 'Compare' },
  { id: 'pipeline', label: 'Agent Pipeline' },
  { id: 'accuracy', label: 'Accuracy' },
  { id: 'report', label: 'Report' },
  { id: 'chennai', label: 'Chennai' },
  { id: 'helplines', label: 'Helplines' },
  { id: 'isro-hub', label: 'ISRO Hub' },
  { id: 'about', label: 'About' },
];

interface TopBarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
  onOpenReport: () => void;
  hasAssessment: boolean;
  isUserUploadMode: boolean;
  isAnalyzing?: boolean;
  onRequestNewMission: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  activeTab,
  onSelectTab,
  onOpenReport,
  hasAssessment,
  isUserUploadMode,
  isAnalyzing = false,
  onRequestNewMission,
}) => {
  const tabRefs = useRef<Partial<Record<AppTab, HTMLButtonElement | null>>>({});
  const modeBadgeText = isUserUploadMode ? 'Your upload' : 'Demo data';

  useEffect(() => {
    const activeEl = tabRefs.current[activeTab];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({
        behavior: 'smooth',
        block: 'nearest',
        inline: 'center',
      });
    }
  }, [activeTab]);

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    currentIndex: number
  ) => {
    let nextIndex: number | null = null;
    if (e.key === 'ArrowRight') {
      nextIndex = (currentIndex + 1) % APP_TABS.length;
    } else if (e.key === 'ArrowLeft') {
      nextIndex = (currentIndex - 1 + APP_TABS.length) % APP_TABS.length;
    } else if (e.key === 'Home') {
      nextIndex = 0;
    } else if (e.key === 'End') {
      nextIndex = APP_TABS.length - 1;
    }

    if (nextIndex !== null) {
      e.preventDefault();
      const targetTab = APP_TABS[nextIndex];
      onSelectTab(targetTab.id);
      requestAnimationFrame(() => {
        tabRefs.current[targetTab.id]?.focus();
      });
    }
  };

  return (
    <header className="no-print sticky top-0 z-30 bg-[#0B1F3A] border-b border-white/15 text-white shadow-sm">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-6 min-h-16 py-2 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => onSelectTab('overview')}
            className="text-base sm:text-lg font-bold tracking-tight text-white whitespace-nowrap shrink-0 rounded px-1 py-0.5 focus-visible:outline-2 focus-visible:outline-[#2DD4BF] focus-visible:outline-offset-2"
          >
            DisasterLens AI
          </button>

          {/* Permanent mode badge visible on every tab */}
          <span
            data-testid="global-mode-badge"
            className={`inline-flex items-center px-2.5 py-1 rounded-md text-xs sm:text-sm font-semibold border whitespace-nowrap shrink-0 ${
              isUserUploadMode
                ? 'bg-teal-950/80 border-[#2DD4BF] text-[#99F6E4]'
                : 'bg-amber-950/80 border-amber-400 text-amber-100'
            }`}
          >
            {modeBadgeText}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onRequestNewMission}
            disabled={isAnalyzing}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg border border-white/25 bg-white/10 text-white hover:bg-white/20 disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2DD4BF] focus-visible:outline-offset-2"
          >
            <RotateCcw className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>New mission</span>
          </button>

          {/* Pinned Emergency? Call 112 visible on every tab & screen size */}
          <a
            href="tel:112"
            aria-label="Emergency? Call 112"
            className="inline-flex items-center gap-1.5 px-3 py-2 text-sm font-semibold rounded-lg bg-[#B91C1C] text-white hover:bg-[#991B1B] transition-colors whitespace-nowrap shrink-0 shadow-xs focus-visible:outline-2 focus-visible:outline-white focus-visible:outline-offset-2"
          >
            <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>Emergency? Call 112</span>
          </a>

          <button
            type="button"
            onClick={onOpenReport}
            disabled={!hasAssessment}
            className="px-3.5 sm:px-4 py-2 text-sm font-semibold rounded-lg bg-[#0F766E] text-white hover:bg-[#115E59] disabled:opacity-45 disabled:cursor-not-allowed transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#2DD4BF] focus-visible:outline-offset-2"
          >
            Report
          </button>
        </div>
      </div>

      {/* Accessible 11-Tab Bar (horizontally scrollable on phones with active tab scrolled into view) */}
      <nav
        aria-label="Primary application navigation"
        className="border-t border-white/10 bg-[#091930]"
      >
        <div className="max-w-[1600px] mx-auto px-2 sm:px-6">
          <div
            role="tablist"
            aria-label="DisasterLens views"
            className="tab-scroll flex items-stretch gap-1 overflow-x-auto scroll-smooth"
          >
            {APP_TABS.map((tab, index) => {
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  ref={(el) => {
                    tabRefs.current[tab.id] = el;
                  }}
                  id={`tab-${tab.id}`}
                  role="tab"
                  type="button"
                  aria-selected={isActive}
                  aria-controls="main-tabpanel"
                  tabIndex={isActive ? 0 : -1}
                  onClick={() => onSelectTab(tab.id)}
                  onKeyDown={(e) => handleTabKeyDown(e, index)}
                  className={`relative px-3.5 py-2.5 text-sm whitespace-nowrap shrink-0 border-b-2 transition-colors focus-visible:outline-2 focus-visible:outline-[#2DD4BF] focus-visible:outline-offset-[-2px] ${
                    isActive
                      ? 'border-[#2DD4BF] bg-white/10 text-white font-semibold underline decoration-[#2DD4BF] decoration-2 underline-offset-4'
                      : 'border-transparent text-slate-200 font-medium hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </nav>
    </header>
  );
};
