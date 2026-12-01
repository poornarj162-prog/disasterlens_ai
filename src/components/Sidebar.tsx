import React from 'react';
import {
  Activity,
  Calculator,
  FileText,
  GitCompare,
  Info,
  LayoutDashboard,
  Map as MapIcon,
  MapPin,
  PhoneCall,
  Satellite,
  ScanSearch,
} from 'lucide-react';
import { AppTab } from '../types/assessment';

interface SidebarProps {
  activeTab: AppTab;
  onSelectTab: (tab: AppTab) => void;
}

const SIDEBAR_TABS: Array<{ id: AppTab; label: string; icon: React.ReactNode }> = [
  {
    id: 'overview',
    label: 'Overview',
    icon: <LayoutDashboard className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'analyse',
    label: 'Analyse',
    icon: <ScanSearch className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'map',
    label: 'Map',
    icon: <MapIcon className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'compare',
    label: 'Compare',
    icon: <GitCompare className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'pipeline',
    label: 'Agent Pipeline',
    icon: <Activity className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'accuracy',
    label: 'Accuracy',
    icon: <Calculator className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'report',
    label: 'Report',
    icon: <FileText className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'chennai',
    label: 'Chennai',
    icon: <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'helplines',
    label: 'Helplines',
    icon: <PhoneCall className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'isro-hub',
    label: 'ISRO Hub',
    icon: <Satellite className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
  {
    id: 'about',
    label: 'About',
    icon: <Info className="w-4 h-4 shrink-0" aria-hidden="true" />,
  },
];

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, onSelectTab }) => {
  return (
    <aside
      aria-label="Sidebar workspace navigation"
      className="no-print hidden lg:flex lg:flex-col w-60 shrink-0 bg-[#0B1F3A] text-white border-r border-white/10 min-h-[calc(100vh-6.75rem)]"
    >
      <div className="sticky top-[6.75rem] p-4 space-y-3">
        <div className="px-2.5 text-sm font-semibold uppercase tracking-wider text-slate-200">
          Navigation
        </div>
        <nav aria-label="Workspace views" className="space-y-1">
          {SIDEBAR_TABS.map((tab) => {
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onSelectTab(tab.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`w-full flex items-center gap-2.5 px-3 py-2 text-sm rounded-lg text-left border-l-4 transition-colors focus-visible:outline-2 focus-visible:outline-[#2DD4BF] focus-visible:outline-offset-2 ${
                  isActive
                    ? 'border-[#2DD4BF] bg-[#0F766E] text-white font-semibold underline decoration-[#2DD4BF] underline-offset-4 shadow-xs'
                    : 'border-transparent text-slate-200 font-medium hover:bg-white/10 hover:text-white'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
  );
};
