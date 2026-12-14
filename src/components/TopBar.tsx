import React from 'react';
import { Menu, RefreshCw, WifiOff } from 'lucide-react';
import type { NavigationPage } from '../types/portair.ts';

interface TopBarProps {
  activePage: NavigationPage;
  onOpenMobileMenu: () => void;
  onQuickSimulate: () => void;
  deviceId: string;
}

const PAGE_TITLES: Record<NavigationPage, string> = {
  dashboard: 'Dashboard',
  live: 'Live Monitoring',
  analytics: 'Analytics',
  sessions: 'Testing Sessions',
  reports: 'Reports',
  devices: 'Device Management',
  settings: 'Settings',
};

export const TopBar: React.FC<TopBarProps> = ({
  activePage,
  onOpenMobileMenu,
  onQuickSimulate,
  deviceId,
}) => {
  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 no-print">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="lg:hidden rounded-lg p-2 text-slate-600 hover:bg-slate-100 hover:text-slate-900 transition-colors shrink-0"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden sm:inline font-display font-semibold text-slate-900 whitespace-nowrap shrink-0">
            PORTAIR
          </span>
          <span className="hidden sm:inline text-slate-300" aria-hidden="true">/</span>
          <h1 className="font-display font-semibold text-slate-800 truncate">
            {PAGE_TITLES[activePage]}
          </h1>
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">
        <div className="hidden md:flex items-center gap-2 text-xs text-slate-600 whitespace-nowrap">
          <WifiOff className="h-3.5 w-3.5 text-amber-600 shrink-0" />
          <span className="font-mono font-medium text-amber-700">DEMO DATA</span>
          <span className="text-slate-300" aria-hidden="true">·</span>
          <span className="font-mono text-slate-500">{deviceId}</span>
        </div>

        <button
          type="button"
          onClick={onQuickSimulate}
          className="inline-flex items-center gap-2 px-3 sm:px-3.5 py-2 rounded-lg bg-[#0B162C] text-white text-xs font-medium hover:bg-[#162947] transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
        >
          <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
          <span className="sm:hidden">Sample</span>
          <span className="hidden sm:inline">Sample Reading</span>
        </button>
      </div>
    </header>
  );
};
