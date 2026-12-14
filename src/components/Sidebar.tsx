import React from 'react';
import {
  Activity,
  BarChart3,
  ClipboardList,
  Cpu,
  FileText,
  LayoutDashboard,
  Settings,
  WifiOff,
  X,
} from 'lucide-react';
import type { NavigationPage } from '../types/portair.ts';

interface SidebarProps {
  activePage: NavigationPage;
  onNavigate: (page: NavigationPage) => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  activeAlertsCount: number;
  pendingSdCount: number;
}

const NAV_ITEMS: Array<{
  id: NavigationPage;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'live', label: 'Live Monitoring', icon: Activity },
  { id: 'analytics', label: 'Analytics', icon: BarChart3 },
  { id: 'sessions', label: 'Testing Sessions', icon: ClipboardList },
  { id: 'reports', label: 'Reports', icon: FileText },
  { id: 'devices', label: 'Device Management', icon: Cpu },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export const Sidebar: React.FC<SidebarProps> = ({
  activePage,
  onNavigate,
  mobileOpen,
  onCloseMobile,
  activeAlertsCount,
  pendingSdCount,
}) => {
  const handleSelect = (page: NavigationPage) => {
    onNavigate(page);
    onCloseMobile();
  };

  const sidebarContent = (
    <div className="flex h-full w-64 flex-col bg-[#0B162C] text-slate-200 border-r border-[#162947]">
      <div className="flex h-16 items-center justify-between px-5 border-b border-[#162947]">
        <div className="flex items-center gap-3">
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect width="28" height="28" rx="6" fill="#132544" />
            <path
              d="M6 17.5C8.5 17.5 9.5 11.5 12.5 11.5C15.5 11.5 16.5 19 19 19C20.8 19 21.5 15 22.5 14"
              stroke="#34D399"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <circle cx="12.5" cy="11.5" r="2" fill="#FFFFFF" />
          </svg>
          <div>
            <div className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              PORTAIR
            </div>
            <div className="text-[11px] text-slate-400 whitespace-nowrap">
              Air Quality Monitor
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="lg:hidden rounded-md p-1.5 text-slate-400 hover:bg-white/10 hover:text-white transition-colors"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Primary Navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activePage === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleSelect(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 ${
                isActive
                  ? 'bg-[#162947] text-white'
                  : 'text-slate-300 hover:bg-white/5 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    isActive ? 'text-emerald-400' : 'text-slate-400'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'dashboard' && activeAlertsCount > 0 && (
                <span className="text-xs font-mono tabular-nums text-amber-300 ml-2">
                  {activeAlertsCount}
                </span>
              )}
              {item.id === 'devices' && pendingSdCount > 0 && (
                <span className="text-xs font-mono tabular-nums text-emerald-300 ml-2">
                  {pendingSdCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-[#162947] px-4 py-4 space-y-2.5 bg-[#091224]">
        <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
          <WifiOff className="h-3.5 w-3.5 shrink-0" />
          <span>ESP32 Not Connected</span>
        </div>
        <div className="text-xs text-slate-400 leading-relaxed">
          DEMO DATA active. Readings are simulated locally until hardware pairs over API.
        </div>
        <div className="pt-1 border-t border-[#162947] text-[11px] font-mono text-slate-400 flex items-center justify-between tabular-nums">
          <span>ESP32 DevKit V1</span>
          <span>Offline</span>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block shrink-0 h-screen sticky top-0 no-print">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex no-print" role="dialog" aria-modal="true" aria-label="Navigation menu">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
