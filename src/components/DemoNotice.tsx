import React from 'react';
import { Info } from 'lucide-react';

interface DemoNoticeProps {
  contextNote?: string;
}

export const DemoNotice: React.FC<DemoNoticeProps> = ({ contextNote }) => {
  return (
    <div className="bg-amber-50/80 border border-amber-200 rounded-xl px-4 py-3 flex flex-wrap lg:flex-nowrap items-center justify-between gap-3 text-xs text-amber-950 no-print">
      <div className="flex items-start sm:items-center gap-2.5">
        <Info className="h-4 w-4 text-amber-700 shrink-0 mt-0.5 sm:mt-0" />
        <p className="leading-relaxed">
          <span className="font-semibold">DEMO DATA — Hardware Offline:</span>{' '}
          ESP32 DevKit V1 is not connected. All readings, locations, operators, and sessions shown are simulated examples (not actual field measurements).
          {contextNote ? ` ${contextNote}` : ''}
        </p>
      </div>
      <span className="font-mono text-[11px] text-amber-800 whitespace-nowrap shrink-0">
        IST (Asia/Kolkata) · Simulated RTC
      </span>
    </div>
  );
};
