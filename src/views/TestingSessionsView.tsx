import React, { useState } from 'react';
import { FileText, Plus, Trash2 } from 'lucide-react';
import type { EnvironmentProfileId, NavigationPage, TestingSession } from '../types/portair.ts';
import {
  computeMetricStats,
  ENVIRONMENT_PROFILES,
  formatDateTimeReadable,
} from '../utils/telemetry.ts';
import { DemoNotice } from '../components/DemoNotice.tsx';

interface TestingSessionsViewProps {
  sessions: TestingSession[];
  onCreateSession: (payload: {
    title: string;
    siteName: string;
    environmentId: EnvironmentProfileId;
    operatorName: string;
    notes: string;
    sampleCount: number;
  }) => Promise<void>;
  onDeleteSession: (id: string) => Promise<void>;
  onOpenReportForSession: (sessionId: string) => void;
  onNavigate: (page: NavigationPage) => void;
}

export const TestingSessionsView: React.FC<TestingSessionsViewProps> = ({
  sessions,
  onCreateSession,
  onDeleteSession,
  onOpenReportForSession,
}) => {
  const [filterEnv, setFilterEnv] = useState<'all' | EnvironmentProfileId>('all');
  const [selectedId, setSelectedId] = useState<string>(sessions[0]?.id ?? '');

  const [title, setTitle] = useState('');
  const [siteName, setSiteName] = useState('');
  const [environmentId, setEnvironmentId] = useState<EnvironmentProfileId>('traffic');
  const [operatorName, setOperatorName] = useState('');
  const [sampleCount, setSampleCount] = useState(12);
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filteredSessions =
    filterEnv === 'all' ? sessions : sessions.filter((s) => s.environmentId === filterEnv);

  const selectedSession =
    filteredSessions.find((s) => s.id === selectedId) ?? filteredSessions[0] ?? null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !siteName.trim() || !operatorName.trim()) {
      setFormError('Please enter a session title, deployment site name, and operator name.');
      return;
    }
    setFormError(null);
    setSubmitting(true);
    try {
      await onCreateSession({
        title: title.trim(),
        siteName: siteName.trim(),
        environmentId,
        operatorName: operatorName.trim(),
        notes: notes.trim(),
        sampleCount,
      });
      setTitle('');
      setSiteName('');
      setOperatorName('');
      setNotes('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      <DemoNotice contextNote="Listed sessions, sites, and operators are simulated examples — not actual field measurements." />

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
          <div>
            <h2 className="text-base font-display font-semibold text-slate-900">
              New Demo Testing Session
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Create a simulated example session for traffic, industrial, waste, or campus locations.
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5" noValidate>
            <div>
              <label htmlFor="session-title" className="block text-xs font-medium text-slate-700 mb-1">
                Session Title
              </label>
              <input
                id="session-title"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Afternoon Gate Survey"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="session-site" className="block text-xs font-medium text-slate-700 mb-1">
                Deployment Site Name
              </label>
              <input
                id="session-site"
                type="text"
                value={siteName}
                onChange={(e) => setSiteName(e.target.value)}
                placeholder="e.g., Main Campus East Gate"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="session-env" className="block text-xs font-medium text-slate-700 mb-1">
                  Environment Type
                </label>
                <select
                  id="session-env"
                  value={environmentId}
                  onChange={(e) => setEnvironmentId(e.target.value as EnvironmentProfileId)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                >
                  <option value="traffic">Traffic Corridor</option>
                  <option value="industrial">Industrial Environment</option>
                  <option value="waste">Waste Disposal Area</option>
                  <option value="campus">Schools & Colleges</option>
                </select>
              </div>

              <div>
                <label htmlFor="session-samples" className="block text-xs font-medium text-slate-700 mb-1">
                  Simulated Samples
                </label>
                <input
                  id="session-samples"
                  type="number"
                  min={6}
                  max={60}
                  value={sampleCount}
                  onChange={(e) => setSampleCount(Number(e.target.value) || 12)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono tabular-nums text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
                />
              </div>
            </div>

            <div>
              <label htmlFor="session-operator" className="block text-xs font-medium text-slate-700 mb-1">
                Field Operator
              </label>
              <input
                id="session-operator"
                type="text"
                value={operatorName}
                onChange={(e) => setOperatorName(e.target.value)}
                placeholder="e.g., S. Rao"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            <div>
              <label htmlFor="session-notes" className="block text-xs font-medium text-slate-700 mb-1">
                Field Notes (Optional)
              </label>
              <textarea
                id="session-notes"
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Wind direction, tripod height, nearby activity..."
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-600"
              />
            </div>

            {formError && (
              <p className="text-xs text-rose-700 font-medium" role="alert">
                {formError}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#0B162C] text-white text-xs font-medium hover:bg-[#162947] disabled:opacity-60 transition-colors whitespace-nowrap"
            >
              <Plus className="h-4 w-4 text-emerald-400" />
              <span>{submitting ? 'Creating Session...' : 'Create Demo Session'}</span>
            </button>
          </form>
        </section>

        <div className="xl:col-span-2 space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  Example & Demo Sessions ({filteredSessions.length})
                </h3>
                <p className="text-xs text-slate-500">
                  Simulated example records (IST) · Select a session to preview or download PDF
                </p>
              </div>

              <div className="inline-flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
                {(['all', 'traffic', 'industrial', 'waste', 'campus'] as const).map((env) => (
                  <button
                    key={env}
                    type="button"
                    onClick={() => setFilterEnv(env)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                      filterEnv === env
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {env === 'all' ? 'All Sites' : ENVIRONMENT_PROFILES[env].shortName}
                  </button>
                ))}
              </div>
            </div>

            {filteredSessions.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">
                No testing sessions match the selected site filter.
              </div>
            ) : (
              <div className="divide-y divide-slate-100">
                {filteredSessions.map((session) => {
                  const isSelected = selectedSession?.id === session.id;
                  const pmStats = computeMetricStats(
                    session.readings.map((r) => r.particulateMassUgM3),
                  );
                  const gasStats = computeMetricStats(
                    session.readings.map((r) => r.gasResponseRaw),
                  );
                  return (
                    <div
                      key={session.id}
                      className={`p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-colors ${
                        isSelected ? 'bg-slate-50' : 'hover:bg-slate-50/60'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedId(session.id)}
                        className="text-left min-w-0 flex-1 focus-visible:outline-none"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {session.title}
                          </span>
                          <span className="text-xs text-slate-400" aria-hidden="true">·</span>
                          <span className="text-xs text-emerald-700 font-medium">
                            {ENVIRONMENT_PROFILES[session.environmentId].shortName}
                          </span>
                        </div>
                        <div className="text-xs text-slate-600 mt-0.5">
                          {session.siteName} <span aria-hidden="true">·</span> Operator: {session.operatorName}
                        </div>
                        <div className="text-[11px] font-mono text-slate-500 mt-1 tabular-nums">
                          {formatDateTimeReadable(session.startedAt)} · {session.readings.length} samples · Mean {pmStats.mean.toFixed(1)} µg/m³ · {Math.round(gasStats.mean)} ADC
                        </div>
                      </button>

                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenReportForSession(session.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-medium text-slate-700 hover:bg-slate-100 transition-colors whitespace-nowrap"
                        >
                          <FileText className="h-3.5 w-3.5 text-emerald-700" />
                          <span>Report</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDeleteSession(session.id)}
                          aria-label={`Delete session ${session.title}`}
                          className="p-2 rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-rose-700 hover:border-rose-200 transition-colors"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {selectedSession && (
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-3">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Session Details: {selectedSession.title}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {selectedSession.siteName} · {selectedSession.deviceId} · DEMO DATA
                  </p>
                </div>
                <span className="text-xs font-mono text-slate-500 tabular-nums">
                  {selectedSession.readings.length} logged points
                </span>
              </div>
              {selectedSession.notes && (
                <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200/80 rounded-lg p-3">
                  {selectedSession.notes}
                </p>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
