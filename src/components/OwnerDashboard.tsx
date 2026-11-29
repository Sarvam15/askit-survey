import { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  CartesianGrid,
} from 'recharts';
import {
  ShieldAlert,
  Lock,
  LogOut,
  Download,
  RotateCcw,
  Ban,
  Search,
  Clock,
  Users,
  CheckCircle2,
  History,
  AlertTriangle,
} from 'lucide-react';
import { SURVEY_CONFIG } from '../data/surveyQuestions';
import { SpotlightCard } from './reactbits/SpotlightCard';

interface SubmissionRecord {
  id: string;
  surveyId: string;
  rollNumber: string;
  respondentName: string | null;
  deviceId: string;
  answers: Record<string, string>;
  completionTimeMs: number;
  status: 'active' | 'revoked';
  createdAt: string;
  revokedAt: string | null;
  revocationReason: string | null;
}

interface AuditEntry {
  id: string;
  submissionId: string;
  rollNumber: string;
  action: 'revoked' | 'restored';
  reason: string | null;
  createdAt: string;
}

interface AnalyticsPayload {
  summary: {
    totalRecords: number;
    activeCount: number;
    revokedCount: number;
    avgCompletionTimeMs: number;
  };
  questionDistributions: Record<string, Record<string, number>>;
  trends: Array<{ date: string; count: number }>;
  submissions: SubmissionRecord[];
  auditLogs: AuditEntry[];
}

interface AuthStatus {
  authenticated: boolean;
  locked: boolean;
  lockedUntil: string | null;
  remainingMs: number;
  failedAttempts: number;
  maxAttempts: number;
  attemptsRemaining: number;
}

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function OwnerDashboard() {
  const [authStatus, setAuthStatus] = useState<AuthStatus | null>(null);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [countdownMs, setCountdownMs] = useState(0);
  const [loggingIn, setLoggingIn] = useState(false);

  const [analytics, setAnalytics] = useState<AnalyticsPayload | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [actionMessage, setActionMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'revoked'>('all');
  const [selectedQuestionId, setSelectedQuestionId] = useState(
    SURVEY_CONFIG.questions[0]?.id || ''
  );

  const fetchAuthStatus = useCallback(async () => {
    try {
      const res = await fetch('/api/admin/auth/status');
      if (!res.ok) return;
      const data: AuthStatus = await res.json();
      setAuthStatus(data);
      setCountdownMs(data.remainingMs || 0);
    } catch {
      // Ignore network errors on initial check
    }
  }, []);

  const fetchAnalytics = useCallback(async () => {
    setLoadingData(true);
    try {
      const res = await fetch('/api/admin/analytics');
      if (res.status === 401) {
        setAuthStatus((prev) => (prev ? { ...prev, authenticated: false } : null));
        return;
      }
      if (!res.ok) return;
      const data: AnalyticsPayload = await res.json();
      setAnalytics(data);
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    fetchAuthStatus();
  }, [fetchAuthStatus]);

  useEffect(() => {
    if (authStatus?.authenticated) {
      fetchAnalytics();
    }
  }, [authStatus?.authenticated, fetchAnalytics]);

  // Live 1-second countdown timer during 45-minute lockout
  useEffect(() => {
    if (!authStatus?.locked || countdownMs <= 0) return;
    const timer = window.setInterval(() => {
      setCountdownMs((prev) => {
        if (prev <= 1000) {
          fetchAuthStatus();
          return 0;
        }
        return prev - 1000;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [authStatus?.locked, countdownMs, fetchAuthStatus]);

  const handleLogin = async (e: FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    setLoggingIn(true);
    try {
      const res = await fetch('/api/admin/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setAuthError(data.error || 'Authentication failed.');
        setAuthStatus((prev) => ({
          authenticated: false,
          locked: Boolean(data.locked),
          lockedUntil: data.lockedUntil || null,
          remainingMs: data.remainingMs || 0,
          failedAttempts: data.failedAttempts ?? (prev?.failedAttempts || 0) + 1,
          maxAttempts: data.maxAttempts ?? 5,
          attemptsRemaining: data.attemptsRemaining ?? 0,
        }));
        setCountdownMs(data.remainingMs || 0);
        setPasscode('');
        return;
      }
      setPasscode('');
      setAuthStatus({
        authenticated: true,
        locked: false,
        lockedUntil: null,
        remainingMs: 0,
        failedAttempts: 0,
        maxAttempts: 5,
        attemptsRemaining: 5,
      });
    } catch {
      setAuthError('Unable to reach authentication server.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await fetch('/api/admin/auth/logout', { method: 'POST' });
    setAnalytics(null);
    fetchAuthStatus();
  };

  const handleRevoke = async (sub: SubmissionRecord) => {
    setActionMessage(null);
    const res = await fetch(`/api/admin/submissions/${sub.id}/revoke`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ reason: 'Revoked via Owner Console' }),
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMessage({ type: 'error', text: data.error || 'Failed to revoke submission.' });
      return;
    }
    setActionMessage({
      type: 'success',
      text: `Revoked ${sub.rollNumber}. Record retained in audit history and respondent eligibility restored.`,
    });
    fetchAnalytics();
  };

  const handleRestore = async (sub: SubmissionRecord) => {
    setActionMessage(null);
    const res = await fetch(`/api/admin/submissions/${sub.id}/restore`, {
      method: 'POST',
    });
    const data = await res.json();
    if (!res.ok) {
      setActionMessage({ type: 'error', text: data.error || 'Cannot restore submission.' });
      return;
    }
    setActionMessage({
      type: 'success',
      text: `Restored ${sub.rollNumber} to active status.`,
    });
    fetchAnalytics();
  };

  const filteredSubmissions = useMemo(() => {
    if (!analytics) return [];
    const q = searchQuery.trim().toLowerCase();
    return analytics.submissions.filter((sub) => {
      if (statusFilter !== 'all' && sub.status !== statusFilter) return false;
      if (!q) return true;
      return (
        sub.rollNumber.toLowerCase().includes(q) ||
        (sub.respondentName || '').toLowerCase().includes(q)
      );
    });
  }, [analytics, searchQuery, statusFilter]);

  const selectedQuestion = useMemo(
    () => SURVEY_CONFIG.questions.find((q) => q.id === selectedQuestionId),
    [selectedQuestionId]
  );

  const chartData = useMemo(() => {
    if (!selectedQuestion || !analytics) return [];
    const counts = analytics.questionDistributions[selectedQuestion.id] || {};
    return selectedQuestion.options.map((opt) => ({
      name: opt.label.length > 26 ? `${opt.label.slice(0, 24)}…` : opt.label,
      fullLabel: opt.label,
      count: counts[opt.id] || 0,
    }));
  }, [analytics, selectedQuestion]);

  // Passcode Gate View
  if (!authStatus?.authenticated) {
    const isLocked = Boolean(authStatus?.locked && countdownMs > 0);

    return (
      <section className="mx-auto max-w-lg px-4 py-16 sm:py-24">
        <div className="rounded-3xl border border-[#082a1c]/15 bg-[#082a1c] p-8 text-white shadow-2xl">
          <div className="inline-flex items-center gap-2 rounded-full bg-[#cdff8c]/15 px-3 py-1 font-mono text-xs font-medium text-[#cdff8c]">
            <Lock className="h-3.5 w-3.5" />
            RESTRICTED OWNER ACCESS
          </div>

          <h1 className="mt-5 text-3xl font-semibold tracking-tight">Owner Analytics Gate</h1>
          <p className="mt-2 text-sm text-white/70">
            Enter your owner passcode to inspect response distributions, manage revocations, and
            export verified CSV records.
          </p>

          {isLocked ? (
            <div
              data-testid="lockout-banner"
              className="mt-6 rounded-2xl border border-red-400/35 bg-red-500/15 p-5"
            >
              <div className="flex items-center gap-2.5 font-semibold text-red-200">
                <ShieldAlert className="h-5 w-5 text-red-300" />
                <span>45-Minute Security Lockout Active</span>
              </div>
              <p className="mt-2 text-sm text-red-100/80">
                5 consecutive incorrect passcode attempts were detected. Passcode entry is disabled
                until the cooldown expires.
              </p>
              <div className="mt-4 flex items-center justify-between rounded-xl bg-black/30 px-4 py-3 font-mono">
                <span className="text-xs uppercase tracking-wider text-white/65">
                  Time Remaining
                </span>
                <span
                  data-testid="lockout-countdown"
                  className="text-xl font-bold text-[#cdff8c] tabular-nums"
                >
                  {formatCountdown(countdownMs)}
                </span>
              </div>
            </div>
          ) : (
            <form onSubmit={handleLogin} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="owner-passcode-input"
                  className="block font-mono text-xs uppercase tracking-wider text-white/75"
                >
                  Owner Passcode
                </label>
                <input
                  id="owner-passcode-input"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Enter owner passcode"
                  className="mt-2 min-h-[48px] w-full rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white placeholder:text-white/40 focus:border-[#cdff8c] focus:outline-none"
                />
              </div>

              {authStatus && (
                <div className="flex items-center justify-between font-mono text-xs text-white/65 tabular-nums">
                  <span>Failed attempts: {authStatus.failedAttempts}/5</span>
                  <span className="text-[#cdff8c]">
                    {authStatus.attemptsRemaining} remaining
                  </span>
                </div>
              )}

              {authError && (
                <div
                  role="alert"
                  className="flex items-start gap-2 rounded-xl border border-red-400/30 bg-red-500/15 p-3 text-sm text-red-100"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
                  <span>{authError}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={loggingIn}
                className="btn-wipe w-full min-h-[48px] cursor-pointer rounded-full bg-[#cdff8c] px-6 py-3 text-sm font-semibold text-[#082a1c] shadow-lg disabled:opacity-60"
              >
                {loggingIn ? 'Verifying…' : 'Unlock Owner Console'}
              </button>
            </form>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-[#082a1c]/10 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <span className="font-mono text-xs font-medium uppercase tracking-widest text-[#082a1c]/60">
            OWNER ANALYTICS CONSOLE
          </span>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#082a1c]">
            Cohort Pulse Telemetry
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/admin/export.csv"
            className="btn-wipe-dark inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#082a1c]/20 bg-white px-5 py-2 text-sm font-semibold text-[#082a1c]"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#082a1c] px-5 py-2 text-sm font-semibold text-white hover:bg-[#0f3d29]"
          >
            <LogOut className="h-4 w-4" />
            <span>Lock Session</span>
          </button>
        </div>
      </div>

      {actionMessage && (
        <div
          role="status"
          className={`mt-6 flex items-center justify-between rounded-2xl border px-4 py-3 text-sm ${
            actionMessage.type === 'success'
              ? 'border-[#082a1c]/20 bg-[#cdff8c]/35 text-[#082a1c]'
              : 'border-red-300 bg-red-50 text-red-900'
          }`}
        >
          <span>{actionMessage.text}</span>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="ml-4 font-mono text-xs underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary Bento Metrics */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <SpotlightCard className="rounded-3xl bg-[#082a1c] p-6 text-white shadow-md">
          <div className="flex items-center justify-between text-white/70">
            <span className="font-mono text-xs uppercase tracking-wider">Active Submissions</span>
            <CheckCircle2 className="h-4 w-4 text-[#cdff8c]" />
          </div>
          <div
            data-testid="metric-active-count"
            className="mt-3 text-4xl font-semibold tracking-tight text-[#cdff8c] tabular-nums"
          >
            {analytics?.summary.activeCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-white/60">Counted in live distributions</div>
        </SpotlightCard>

        <SpotlightCard className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between text-[#082a1c]/65">
            <span className="font-mono text-xs uppercase tracking-wider">Revoked Records</span>
            <Ban className="h-4 w-4 text-[#082a1c]" />
          </div>
          <div
            data-testid="metric-revoked-count"
            className="mt-3 text-4xl font-semibold tracking-tight text-[#082a1c] tabular-nums"
          >
            {analytics?.summary.revokedCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-[#082a1c]/55">Excluded from active stats</div>
        </SpotlightCard>

        <SpotlightCard className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between text-[#082a1c]/65">
            <span className="font-mono text-xs uppercase tracking-wider">Avg Completion</span>
            <Clock className="h-4 w-4 text-[#082a1c]" />
          </div>
          <div className="mt-3 text-4xl font-semibold tracking-tight text-[#082a1c] tabular-nums">
            {analytics?.summary.avgCompletionTimeMs
              ? `${Math.round(analytics.summary.avgCompletionTimeMs / 1000)}s`
              : '0s'}
          </div>
          <div className="mt-1 text-xs text-[#082a1c]/55">Across active respondents</div>
        </SpotlightCard>

        <SpotlightCard className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
          <div className="flex items-center justify-between text-[#082a1c]/65">
            <span className="font-mono text-xs uppercase tracking-wider">Total History</span>
            <Users className="h-4 w-4 text-[#082a1c]" />
          </div>
          <div className="mt-3 text-4xl font-semibold tracking-tight text-[#082a1c] tabular-nums">
            {analytics?.summary.totalRecords ?? 0}
          </div>
          <div className="mt-1 text-xs text-[#082a1c]/55">Active + retained revocations</div>
        </SpotlightCard>
      </div>

      {/* Charts Grid */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Per-Question Distribution */}
        <div className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#082a1c]">
                Response Distribution by Question
              </h2>
              <p className="text-xs text-[#082a1c]/60">
                Active submissions only
              </p>
            </div>
            <select
              aria-label="Select question for distribution chart"
              value={selectedQuestionId}
              onChange={(e) => setSelectedQuestionId(e.target.value)}
              className="min-h-[44px] rounded-xl border border-[#082a1c]/15 bg-[#f8faf7] px-3 py-2 text-xs font-medium text-[#082a1c] focus:border-[#082a1c] focus:outline-none"
            >
              {SURVEY_CONFIG.questions.map((q) => (
                <option key={q.id} value={q.id}>
                  0{q.stepNumber}. {q.category}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-6 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData} margin={{ top: 8, right: 16, left: -12, bottom: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(8,42,28,0.08)" />
                <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#082a1c' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#082a1c' }} />
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid rgba(8,42,28,0.15)',
                    fontSize: 12,
                  }}
                />
                <Bar dataKey="count" fill="#082a1c" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Submission Trend */}
        <div className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="text-lg font-semibold text-[#082a1c]">Daily Submission Trend</h2>
          <p className="text-xs text-[#082a1c]/60">Active responses over time</p>

          <div className="mt-6 h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={analytics?.trends || []}
                margin={{ top: 8, right: 12, left: -16, bottom: 8 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(8,42,28,0.08)" />
                <XAxis dataKey="date" tick={{ fontSize: 11, fill: '#082a1c' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#082a1c' }} />
                <Tooltip />
                <Area
                  type="monotone"
                  dataKey="count"
                  stroke="#082a1c"
                  strokeWidth={2.5}
                  fill="#cdff8c"
                  fillOpacity={0.55}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Submissions Table */}
      <div className="mt-8 rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#082a1c]">Respondent Submissions</h2>
            <p className="text-xs text-[#082a1c]/60">
              Search by Roll Number or Name, revoke active entries, or restore revoked records.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#082a1c]/45" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search roll number…"
                className="min-h-[44px] rounded-xl border border-[#082a1c]/15 bg-[#f8faf7] pl-9 pr-3 text-sm text-[#082a1c] focus:border-[#082a1c] focus:outline-none"
              />
            </div>

            <select
              aria-label="Filter submissions by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'revoked')}
              className="min-h-[44px] rounded-xl border border-[#082a1c]/15 bg-[#f8faf7] px-3 py-2 text-sm text-[#082a1c] focus:border-[#082a1c] focus:outline-none"
            >
              <option value="all">All Statuses</option>
              <option value="active">Active Only</option>
              <option value="revoked">Revoked Only</option>
            </select>
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#082a1c]/10 font-mono text-xs uppercase tracking-wider text-[#082a1c]/55">
                <th className="py-3 pr-4">Roll Number</th>
                <th className="py-3 pr-4">Name</th>
                <th className="py-3 pr-4">Status</th>
                <th className="py-3 pr-4">Duration</th>
                <th className="py-3 pr-4">Submitted</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#082a1c]/8">
              {loadingData && filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#082a1c]/60">
                    Loading submissions…
                  </td>
                </tr>
              ) : filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#082a1c]/60">
                    No submissions match the current filter.
                  </td>
                </tr>
              ) : (
                filteredSubmissions.map((sub) => (
                  <tr key={sub.id} data-testid={`submission-row-${sub.rollNumber}`}>
                    <td className="py-3.5 pr-4 font-mono font-semibold text-[#082a1c]">
                      {sub.rollNumber}
                    </td>
                    <td className="py-3.5 pr-4 text-[#082a1c]/80">
                      {sub.respondentName || '—'}
                    </td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`inline-flex rounded-full px-2.5 py-0.5 font-mono text-xs font-medium ${
                          sub.status === 'active'
                            ? 'bg-[#cdff8c] text-[#082a1c]'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-[#082a1c]/70 tabular-nums">
                      {Math.round(sub.completionTimeMs / 1000)}s
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-[#082a1c]/70">
                      {new Date(sub.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 text-right">
                      {sub.status === 'active' ? (
                        <button
                          type="button"
                          onClick={() => handleRevoke(sub)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleRestore(sub)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-[#082a1c]/20 bg-[#eef3ec] px-3.5 py-1.5 text-xs font-semibold text-[#082a1c] hover:bg-[#cdff8c]/50"
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                          Restore
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Revocation Audit Log */}
      <div className="mt-8 rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-[#082a1c]" />
          <h2 className="text-lg font-semibold text-[#082a1c]">Revocation &amp; Restoration Audit Log</h2>
        </div>

        <div className="mt-4 space-y-2">
          {!analytics || analytics.auditLogs.length === 0 ? (
            <p className="text-sm text-[#082a1c]/55">No revocation or restoration events recorded yet.</p>
          ) : (
            analytics.auditLogs.map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#082a1c]/8 bg-[#f8faf7] px-4 py-3 text-xs"
              >
                <div className="flex items-center gap-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 font-mono font-semibold uppercase ${
                      entry.action === 'revoked'
                        ? 'bg-red-100 text-red-800'
                        : 'bg-[#cdff8c] text-[#082a1c]'
                    }`}
                  >
                    {entry.action}
                  </span>
                  <span className="font-mono font-semibold text-[#082a1c]">
                    {entry.rollNumber}
                  </span>
                  <span className="text-[#082a1c]/70">{entry.reason}</span>
                </div>
                <span className="font-mono text-[#082a1c]/55">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </div>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
