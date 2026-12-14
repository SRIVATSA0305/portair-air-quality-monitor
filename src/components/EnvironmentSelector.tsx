import React from 'react';
import type { EnvironmentProfileId } from '../types/portair.ts';
import { ENVIRONMENT_PROFILES } from '../utils/telemetry.ts';

interface EnvironmentSelectorProps {
  selected: EnvironmentProfileId;
  onChange: (env: EnvironmentProfileId) => void;
}

const ORDER: EnvironmentProfileId[] = ['traffic', 'industrial', 'waste', 'campus'];

export const EnvironmentSelector: React.FC<EnvironmentSelectorProps> = ({
  selected,
  onChange,
}) => {
  return (
    <div
      className="grid grid-cols-2 sm:inline-flex items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg"
      role="group"
      aria-label="Deployment environment profile"
    >
      {ORDER.map((id) => {
        const profile = ENVIRONMENT_PROFILES[id];
        const isActive = selected === id;
        return (
          <button
            key={id}
            type="button"
            onClick={() => onChange(id)}
            aria-pressed={isActive}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600 ${
              isActive
                ? 'bg-white text-slate-900 shadow-xs border border-slate-200/80'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {profile.shortName}
          </button>
        );
      })}
    </div>
  );
};
