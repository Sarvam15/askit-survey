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
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import { motion } from 'framer-motion';
import {
  ShieldAlert,
  Lock,
  LogOut,
  Download,
  Search,
  Clock,
  Users,
  Sparkles,
  ShieldCheck,
  AlertTriangle,
  TrendingUp,
  Pencil,
  Ban,
  X,
  Check,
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

const DONUT_COLORS = ['#082a1c', '#16a34a', '#4ade80', '#cdff8c'];

function formatCountdown(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

function getTopOption(
  dist: Record<string, number> | undefined,
  questionId: string,
  total: number
): { label: string; pct: number; count: number } {
  const question = SURVEY_CONFIG.questions.find((q) => q.id === questionId);
  if (!question || !dist || total === 0) {
    return { label: 'No responses yet', pct: 0, count: 0 };
  }
  let bestOpt = question.options[0];
  let bestCount = -1;
  for (const opt of question.options) {
    const c = dist[opt.id] || 0;
    if (c > bestCount) {
      bestCount = c;
      bestOpt = opt;
    }
  }
  const safeCount = Math.max(0, bestCount);
  return {
    label: bestOpt.label,
    pct: Math.round((safeCount / total) * 100),
    count: safeCount,
  };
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

  const [editingSub, setEditingSub] = useState<SubmissionRecord | null>(null);
  const [editName, setEditName] = useState('');
  const [editAnswers, setEditAnswers] = useState<Record<string, string>>({});
  const [savingEdit, setSavingEdit] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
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
      setActionMessage({ type: 'error', text: data.error || 'Failed to revoke response.' });
      return;
    }
    setActionMessage({
      type: 'success',
      text: `Revoked response for ${sub.rollNumber}. They can now submit again.`,
    });
    fetchAnalytics();
  };

  const openEditModal = (sub: SubmissionRecord) => {
    setEditingSub(sub);
    setEditName(sub.respondentName || '');
    setEditAnswers({ ...sub.answers });
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (!editingSub) return;
    setSavingEdit(true);
    setActionMessage(null);
    try {
      const res = await fetch(`/api/admin/submissions/${editingSub.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          respondentName: editName.trim() || null,
          answers: editAnswers,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionMessage({ type: 'error', text: data.error || 'Failed to save changes.' });
        return;
      }
      setActionMessage({
        type: 'success',
        text: `Updated response for ${editingSub.rollNumber}.`,
      });
      setEditingSub(null);
      fetchAnalytics();
    } finally {
      setSavingEdit(false);
    }
  };

  // Only present active submissions (no revocation data shown)
  const activeSubmissions = useMemo(
    () => (analytics?.submissions || []).filter((s) => s.status === 'active'),
    [analytics]
  );

  const filteredSubmissions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return activeSubmissions;
    return activeSubmissions.filter(
      (sub) =>
        sub.rollNumber.toLowerCase().includes(q) ||
        (sub.respondentName || '').toLowerCase().includes(q)
    );
  }, [activeSubmissions, searchQuery]);

  const totalActive = analytics?.summary.activeCount ?? 0;

  // Derived major takeaways from the 15-question AI Usage & Privacy survey
  const insights = useMemo(() => {
    const dist = analytics?.questionDistributions || {};
    const freqDist = dist['q1_ai_frequency'] || {};
    const regularUsers =
      (freqDist['multiple_daily'] || 0) + (freqDist['few_times_week'] || 0);
    const regularPct = totalActive > 0 ? Math.round((regularUsers / totalActive) * 100) : 0;

    const modelDist = dist['q9_model_preference'] || {};
    const privacyFirstUsers =
      (modelDist['local_offline'] || 0) + (modelDist['private_cloud'] || 0);
    const privacyFirstPct =
      totalActive > 0 ? Math.round((privacyFirstUsers / totalActive) * 100) : 0;

    return {
      regularPct,
      privacyFirstPct,
      topFrequency: getTopOption(dist['q1_ai_frequency'], 'q1_ai_frequency', totalActive),
      topUseCase: getTopOption(dist['q2_primary_use'], 'q2_primary_use', totalActive),
      topDataSharing: getTopOption(dist['q5_sensitive_data'], 'q5_sensitive_data', totalActive),
      topPolicy: getTopOption(dist['q7_policy_awareness'], 'q7_policy_awareness', totalActive),
      topModelSetup: getTopOption(dist['q9_model_preference'], 'q9_model_preference', totalActive),
      topConcern: getTopOption(dist['q13_biggest_concern'], 'q13_biggest_concern', totalActive),
    };
  }, [analytics, totalActive]);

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

  const trustDonutData = useMemo(() => {
    const q = SURVEY_CONFIG.questions.find((item) => item.id === 'q15_overall_trust');
    if (!q || !analytics) return [];
    const counts = analytics.questionDistributions['q15_overall_trust'] || {};
    return q.options.map((opt) => ({
      name: opt.label,
      value: counts[opt.id] || 0,
    }));
  }, [analytics]);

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

          <h1 className="mt-5 text-3xl font-semibold tracking-tight">Owner Console</h1>
          <p className="mt-2 text-sm text-white/70">
            Enter your passcode to view AI Usage &amp; Privacy survey insights and export
            responses.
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
          <span className="font-mono text-xs font-medium uppercase tracking-widest text-[#082a1c]/55">
            ASKIT · OWNER CONSOLE
          </span>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-[#082a1c]">
            AI Usage &amp; Privacy Insights
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <a
            href="/api/admin/export.csv"
            className="btn-wipe-dark inline-flex min-h-[44px] items-center gap-2 rounded-full border border-[#082a1c]/20 bg-white px-5 py-2 text-sm font-semibold text-[#082a1c] transition-transform duration-300 hover:-translate-y-0.5"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </a>

          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#082a1c] px-5 py-2 text-sm font-semibold text-white transition-all duration-300 hover:-translate-y-0.5 hover:bg-[#0f3d29]"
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

      {/* 4 Minimalist Summary KPI Cards */}
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
        >
          <SpotlightCard className="rounded-3xl bg-[#082a1c] p-6 text-white shadow-md">
            <div className="flex items-center justify-between text-white/70">
              <span className="font-mono text-xs uppercase tracking-wider">Total Responses</span>
              <Users className="h-4 w-4 text-[#cdff8c]" />
            </div>
            <div
              data-testid="metric-active-count"
              className="mt-3 text-4xl font-semibold tracking-tight text-[#cdff8c] tabular-nums"
            >
              {totalActive}
            </div>
            <div className="mt-1 text-xs text-white/60">Verified submissions</div>
          </SpotlightCard>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.06 }}
        >
          <SpotlightCard className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between text-[#082a1c]/65">
              <span className="font-mono text-xs uppercase tracking-wider">Frequent AI Users</span>
              <Sparkles className="h-4 w-4 text-[#16a34a]" />
            </div>
            <div className="mt-3 text-4xl font-semibold tracking-tight text-[#082a1c] tabular-nums">
              {insights.regularPct}%
            </div>
            <div className="mt-1 text-xs text-[#082a1c]/55">Daily or weekly usage</div>
          </SpotlightCard>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.12 }}
        >
          <SpotlightCard className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
            <div className="flex items-center justify-between text-[#082a1c]/65">
              <span className="font-mono text-xs uppercase tracking-wider">Privacy-First</span>
              <ShieldCheck className="h-4 w-4 text-[#16a34a]" />
            </div>
            <div className="mt-3 text-4xl font-semibold tracking-tight text-[#082a1c] tabular-nums">
              {insights.privacyFirstPct}%
            </div>
            <div className="mt-1 text-xs text-[#082a1c]/55">Prefer local or zero-retention</div>
          </SpotlightCard>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35, delay: 0.18 }}
        >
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
            <div className="mt-1 text-xs text-[#082a1c]/55">Across all 15 questions</div>
          </SpotlightCard>
        </motion.div>
      </div>

      {/* Key Findings Summary — Major Points Incurred from Survey */}
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: 0.15 }}
        className="mt-8 rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs sm:p-7"
      >
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="font-mono text-xs uppercase tracking-wider text-[#082a1c]/55">
              EXECUTIVE SUMMARY
            </span>
            <h2 className="mt-1 text-xl font-semibold text-[#082a1c]">
              Major Takeaways from the Survey
            </h2>
          </div>
          <TrendingUp className="h-5 w-5 text-[#16a34a]" />
        </div>

        <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {[
            { title: 'Top Usage Cadence', item: insights.topFrequency },
            { title: 'Primary Use Case', item: insights.topUseCase },
            { title: 'Data Sharing Comfort', item: insights.topDataSharing },
            { title: 'Training Opt-Out Awareness', item: insights.topPolicy },
            { title: 'Preferred Sensitive Setup', item: insights.topModelSetup },
            { title: 'Biggest AI Concern', item: insights.topConcern },
          ].map((point) => (
            <div
              key={point.title}
              className="rounded-2xl border border-[#082a1c]/10 bg-[#f8faf7] p-4 transition-all duration-300 hover:-translate-y-0.5 hover:border-[#082a1c]/25 hover:bg-white"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#082a1c]/60">
                  {point.title}
                </span>
                <span className="rounded-full bg-[#cdff8c] px-2.5 py-0.5 font-mono text-xs font-bold text-[#082a1c] tabular-nums">
                  {point.item.pct}%
                </span>
              </div>
              <div className="mt-2 text-sm font-semibold text-[#082a1c]">
                {point.item.label}
              </div>
              <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#082a1c]/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#082a1c] to-[#22c55e] transition-all duration-700"
                  style={{ width: `${point.item.pct}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </motion.div>

      {/* Animated Charts Grid */}
      <div className="mt-8 grid gap-6 lg:grid-cols-12">
        {/* Per-Question Distribution BarChart */}
        <div className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs lg:col-span-7">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-lg font-semibold text-[#082a1c]">
                Response Breakdown by Question
              </h2>
              <p className="text-xs text-[#082a1c]/60">
                Inspect any of the 15 AI Usage &amp; Privacy questions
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
                  {String(q.stepNumber).padStart(2, '0')}. {q.category}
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
                <Bar
                  dataKey="count"
                  fill="#082a1c"
                  radius={[10, 10, 0, 0]}
                  animationDuration={750}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Overall Privacy Trust Donut */}
        <div className="rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs lg:col-span-5">
          <h2 className="text-lg font-semibold text-[#082a1c]">Overall AI Privacy Trust</h2>
          <p className="text-xs text-[#082a1c]/60">Distribution for Question 15</p>

          <div className="mt-4 h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={trustDonutData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={4}
                  animationDuration={800}
                >
                  {trustDonutData.map((entry, idx) => (
                    <Cell
                      key={entry.name}
                      fill={DONUT_COLORS[idx % DONUT_COLORS.length]}
                    />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    borderRadius: 12,
                    border: '1px solid rgba(8,42,28,0.15)',
                    fontSize: 12,
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-2 text-xs">
            {trustDonutData.map((item, idx) => (
              <div key={item.name} className="flex items-center gap-2 text-[#082a1c]/80">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-full"
                  style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                />
                <span className="truncate">{item.name}</span>
                <span className="ml-auto font-mono font-semibold tabular-nums">
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Daily Submission Trend */}
      <div className="mt-6 rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
        <h2 className="text-lg font-semibold text-[#082a1c]">Daily Submission Trend</h2>
        <p className="text-xs text-[#082a1c]/60">Verified responses collected over time</p>

        <div className="mt-6 h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={analytics?.trends || []}
              margin={{ top: 8, right: 16, left: -16, bottom: 8 }}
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
                animationDuration={850}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>

      {/* Clean Respondent Log Table (No Revocation Controls/Data) */}
      <div className="mt-8 rounded-3xl border border-[#082a1c]/12 bg-white p-6 shadow-xs">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-[#082a1c]">Submitted Respondents</h2>
            <p className="text-xs text-[#082a1c]/60">
              Search by Roll Number or Name
            </p>
          </div>

          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-[#082a1c]/45" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search roll number…"
              className="min-h-[44px] w-full rounded-xl border border-[#082a1c]/15 bg-[#f8faf7] pl-9 pr-3 text-sm text-[#082a1c] focus:border-[#082a1c] focus:outline-none sm:w-64"
            />
          </div>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-[#082a1c]/10 font-mono text-xs uppercase tracking-wider text-[#082a1c]/55">
                <th className="py-3 pr-4">Roll Number</th>
                <th className="py-3 pr-4">Name</th>
                <th className="py-3 pr-4">Duration</th>
                <th className="py-3 pr-4">Submitted</th>
                <th className="py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#082a1c]/8">
              {loadingData && filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#082a1c]/60">
                    Loading responses…
                  </td>
                </tr>
              ) : filteredSubmissions.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#082a1c]/60">
                    No responses recorded yet.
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
                    <td className="py-3.5 pr-4 font-mono text-xs text-[#082a1c]/70 tabular-nums">
                      {Math.round(sub.completionTimeMs / 1000)}s
                    </td>
                    <td className="py-3.5 pr-4 font-mono text-xs text-[#082a1c]/70">
                      {new Date(sub.createdAt).toLocaleString()}
                    </td>
                    <td className="py-3.5 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => openEditModal(sub)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-[#082a1c]/20 bg-[#f8faf7] px-3.5 py-1.5 text-xs font-semibold text-[#082a1c] transition-colors hover:bg-[#cdff8c]/50"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                          Edit
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRevoke(sub)}
                          className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full border border-red-200 bg-red-50 px-3.5 py-1.5 text-xs font-semibold text-red-800 transition-colors hover:bg-red-100"
                        >
                          <Ban className="h-3.5 w-3.5" />
                          Revoke
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Response Modal */}
      {editingSub && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit response for ${editingSub.rollNumber}`}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <form
            onSubmit={handleSaveEdit}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#082a1c]/15 bg-white p-6 shadow-2xl sm:p-8"
          >
            <div className="flex items-center justify-between border-b border-[#082a1c]/10 pb-4">
              <div>
                <span className="font-mono text-xs uppercase tracking-wider text-[#082a1c]/55">
                  EDIT RESPONSE · {editingSub.rollNumber}
                </span>
                <h3 className="mt-1 text-xl font-semibold text-[#082a1c]">
                  Update Respondent Answers
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border border-[#082a1c]/15 text-[#082a1c] hover:bg-[#eef3ec]"
                aria-label="Close modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div>
                <label
                  htmlFor="edit-respondent-name"
                  className="block font-mono text-xs uppercase tracking-wider text-[#082a1c]/65"
                >
                  Respondent Name
                </label>
                <input
                  id="edit-respondent-name"
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  placeholder="Optional name"
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-[#082a1c]/15 bg-[#f8faf7] px-3.5 py-2 text-sm text-[#082a1c] focus:border-[#082a1c] focus:outline-none"
                />
              </div>

              <div className="space-y-3 pt-2">
                {SURVEY_CONFIG.questions.map((q) => (
                  <div
                    key={q.id}
                    className="rounded-2xl border border-[#082a1c]/10 bg-[#f8faf7] p-3.5"
                  >
                    <label
                      htmlFor={`edit-${q.id}`}
                      className="block text-xs font-semibold text-[#082a1c]"
                    >
                      {String(q.stepNumber).padStart(2, '0')}. {q.prompt}
                    </label>
                    <select
                      id={`edit-${q.id}`}
                      value={editAnswers[q.id] || ''}
                      onChange={(e) =>
                        setEditAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                      }
                      className="mt-2 min-h-[40px] w-full rounded-xl border border-[#082a1c]/15 bg-white px-3 py-2 text-xs text-[#082a1c] focus:border-[#082a1c] focus:outline-none"
                    >
                      {q.options.map((opt) => (
                        <option key={opt.id} value={opt.id}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6 flex items-center justify-end gap-3 border-t border-[#082a1c]/10 pt-4">
              <button
                type="button"
                onClick={() => setEditingSub(null)}
                className="min-h-[44px] cursor-pointer rounded-full border border-[#082a1c]/15 px-5 py-2 text-sm font-medium text-[#082a1c] hover:bg-[#eef3ec]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="inline-flex min-h-[44px] cursor-pointer items-center gap-2 rounded-full bg-[#082a1c] px-6 py-2 text-sm font-semibold text-[#cdff8c] hover:bg-[#0f3d29] disabled:opacity-60"
              >
                <Check className="h-4 w-4" />
                <span>{savingEdit ? 'Saving…' : 'Save Changes'}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </section>
  );
}
