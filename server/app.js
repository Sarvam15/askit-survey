import crypto from 'node:crypto';
import express from 'express';
import { normalizeRollNumber } from './db.js';
import { resolveStore } from './storage.js';
import {
  LOCKOUT_DURATION_MS,
  MAX_LOGIN_ATTEMPTS,
  SESSION_COOKIE_NAME,
  parseCookies,
  resolveOwnerPasscodeHash,
  signSessionToken,
  verifyPasscodeHash,
  verifySessionToken,
} from './auth.js';

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const sanitized = /^[=+\-@]/.test(str) ? `'${str}` : str;
  if (sanitized.includes(',') || sanitized.includes('"') || sanitized.includes('\n')) {
    return `"${sanitized.replace(/"/g, '""')}"`;
  }
  return sanitized;
}

export function createApp({
  db,
  store: providedStore,
  passcodeHash = resolveOwnerPasscodeHash(),
  sessionSecret = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex'),
  nowFn = () => Date.now(),
} = {}) {
  let storePromise = providedStore ? Promise.resolve(providedStore) : null;
  const getStore = () => {
    if (!storePromise) {
      storePromise = resolveStore({ db });
    }
    return storePromise;
  };
  const app = express();
  app.use(express.json({ limit: '100kb' }));

  const isOwnerAuthenticated = (req) => {
    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    return verifySessionToken(token, sessionSecret, nowFn());
  };

  const requireOwner = (req, res, next) => {
    if (!isOwnerAuthenticated(req)) {
      return res.status(401).json({ error: 'Owner authentication required.' });
    }
    next();
  };

  app.get('/api/health', async (_req, res) => {
    try {
      const store = await getStore();
      res.json({
        ok: true,
        storage: store.kind,
        timestamp: new Date(nowFn()).toISOString(),
      });
    } catch (err) {
      res.status(503).json({
        ok: false,
        error: err?.message || 'Storage not configured.',
        timestamp: new Date(nowFn()).toISOString(),
      });
    }
  });

  // Check if device already has an active submission (never reveals past answers)
  app.get('/api/survey/status', async (req, res, next) => {
    try {
      const store = await getStore();
      const deviceId = typeof req.query.deviceId === 'string' ? req.query.deviceId.trim() : '';
      if (!deviceId) {
        return res.json({ alreadySubmitted: false });
      }
      const alreadySubmitted = await store.hasActiveDevice(deviceId);
      return res.json({ alreadySubmitted });
    } catch (err) {
      return next(err);
    }
  });

  // Submit survey response with strict roll number & device uniqueness
  app.post('/api/survey/submit', async (req, res, next) => {
    try {
      const store = await getStore();
      const { surveyId, rollNumber, respondentName, deviceId, answers, completionTimeMs } =
        req.body || {};

      const normalizedRoll = normalizeRollNumber(rollNumber);
      if (!normalizedRoll || normalizedRoll.length < 1 || normalizedRoll.length > 32) {
        return res.status(400).json({
          error: 'A valid Roll Number (1–32 characters) is required.',
        });
      }

      if (typeof deviceId !== 'string' || deviceId.trim().length < 8) {
        return res.status(400).json({ error: 'Valid browser verification token is required.' });
      }

      if (!answers || typeof answers !== 'object' || Object.keys(answers).length === 0) {
        return res.status(400).json({ error: 'Survey answers are required.' });
      }

      if (await store.hasActiveRoll(normalizedRoll)) {
        return res.status(409).json({
          error: 'You have already completed this survey for this Roll Number.',
          code: 'DUPLICATE_ROLL_NUMBER',
        });
      }

      if (await store.hasActiveDevice(deviceId.trim())) {
        return res.status(409).json({
          error: 'A submission has already been recorded from this browser.',
          code: 'DUPLICATE_DEVICE',
        });
      }

      const id = crypto.randomUUID();
      const createdAt = new Date(nowFn()).toISOString();
      const safeDuration =
        typeof completionTimeMs === 'number' && completionTimeMs > 0
          ? Math.round(completionTimeMs)
          : 1000;

      try {
        await store.insertSubmission({
          id,
          surveyId: typeof surveyId === 'string' && surveyId ? surveyId : 'ai-privacy-pulse-2026',
          rollNumberNorm: normalizedRoll,
          respondentName:
            typeof respondentName === 'string' && respondentName.trim()
              ? respondentName.trim().slice(0, 80)
              : null,
          deviceId: deviceId.trim(),
          answers,
          completionTimeMs: safeDuration,
          createdAt,
        });
      } catch (err) {
        if (err?.code === 'DUPLICATE_SUBMISSION') {
          return res.status(409).json({
            error: 'Duplicate active submission blocked.',
            code: 'DUPLICATE_SUBMISSION',
          });
        }
        throw err;
      }

      return res.status(201).json({
        id,
        status: 'active',
        createdAt,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Owner Auth Status (includes server-side lockout timer)
  app.get('/api/admin/auth/status', async (req, res, next) => {
    try {
      const store = await getStore();
      const now = nowFn();
      const authState = await store.getAuthState(now);
      const locked = Boolean(authState.lockedUntil && authState.lockedUntil > now);
      const remainingMs = locked ? Math.max(0, authState.lockedUntil - now) : 0;

      return res.json({
        authenticated: isOwnerAuthenticated(req),
        locked,
        lockedUntil: locked ? new Date(authState.lockedUntil).toISOString() : null,
        remainingMs,
        failedAttempts: authState.failedAttempts,
        maxAttempts: MAX_LOGIN_ATTEMPTS,
        attemptsRemaining: locked
          ? 0
          : Math.max(0, MAX_LOGIN_ATTEMPTS - authState.failedAttempts),
      });
    } catch (err) {
      return next(err);
    }
  });

  // Owner Login: 5 attempts, 45-minute lockout on 5th failed attempt
  app.post('/api/admin/auth/login', async (req, res, next) => {
    try {
      const store = await getStore();
      const now = nowFn();
      const authState = await store.getAuthState(now);

      if (authState.lockedUntil && authState.lockedUntil > now) {
        const remainingMs = authState.lockedUntil - now;
        return res.status(429).json({
          error: 'Too many failed passcode attempts. Dashboard is locked for 45 minutes.',
          locked: true,
          lockedUntil: new Date(authState.lockedUntil).toISOString(),
          remainingMs,
          failedAttempts: authState.failedAttempts,
          maxAttempts: MAX_LOGIN_ATTEMPTS,
          attemptsRemaining: 0,
        });
      }

      const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode : '';
      const isValid = verifyPasscodeHash(passcode, passcodeHash);

      if (!isValid) {
        const nextAttempts = authState.failedAttempts + 1;
        const shouldLock = nextAttempts >= MAX_LOGIN_ATTEMPTS;
        const lockedUntil = shouldLock ? now + LOCKOUT_DURATION_MS : null;

        await store.updateAuthState(nextAttempts, lockedUntil);

        if (shouldLock) {
          return res.status(429).json({
            error:
              'Maximum 5 failed passcode attempts reached. Owner dashboard locked for 45 minutes.',
            locked: true,
            lockedUntil: new Date(lockedUntil).toISOString(),
            remainingMs: LOCKOUT_DURATION_MS,
            failedAttempts: nextAttempts,
            maxAttempts: MAX_LOGIN_ATTEMPTS,
            attemptsRemaining: 0,
          });
        }

        return res.status(401).json({
          error: `Invalid passcode. ${MAX_LOGIN_ATTEMPTS - nextAttempts} attempt(s) remaining before 45-minute lockout.`,
          locked: false,
          lockedUntil: null,
          remainingMs: 0,
          failedAttempts: nextAttempts,
          maxAttempts: MAX_LOGIN_ATTEMPTS,
          attemptsRemaining: MAX_LOGIN_ATTEMPTS - nextAttempts,
        });
      }

      await store.updateAuthState(0, null);

      const token = signSessionToken(sessionSecret, now);
      const isSecure =
        process.env.NODE_ENV === 'production' &&
        (req.secure || req.headers['x-forwarded-proto'] === 'https');
      res.setHeader(
        'Set-Cookie',
        `${SESSION_COOKIE_NAME}=${encodeURIComponent(
          token
        )}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${Math.floor(12 * 3600)}${
          isSecure ? '; Secure' : ''
        }`
      );

      return res.json({ authenticated: true });
    } catch (err) {
      return next(err);
    }
  });

  app.post('/api/admin/auth/logout', (_req, res) => {
    res.setHeader(
      'Set-Cookie',
      `${SESSION_COOKIE_NAME}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0`
    );
    res.json({ authenticated: false });
  });

  // Owner Analytics & Submissions
  app.get('/api/admin/analytics', requireOwner, async (_req, res, next) => {
    try {
      const store = await getStore();
      const submissions = await store.listSubmissions();
      const activeSubmissions = submissions.filter((s) => s.status === 'active');
      const revokedSubmissions = submissions.filter((s) => s.status === 'revoked');

      const avgCompletionTimeMs =
        activeSubmissions.length > 0
          ? Math.round(
              activeSubmissions.reduce((acc, s) => acc + s.completionTimeMs, 0) /
                activeSubmissions.length
            )
          : 0;

      const questionDistributions = {};
      const trendMap = {};

      for (const sub of activeSubmissions) {
        const dayKey = String(sub.createdAt).slice(0, 10);
        trendMap[dayKey] = (trendMap[dayKey] || 0) + 1;

        for (const [qId, optId] of Object.entries(sub.answers || {})) {
          if (!questionDistributions[qId]) questionDistributions[qId] = {};
          questionDistributions[qId][optId] = (questionDistributions[qId][optId] || 0) + 1;
        }
      }

      const trends = Object.entries(trendMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([date, count]) => ({ date, count }));

      const auditLogs = await store.listAuditLogs();

      return res.json({
        summary: {
          totalRecords: submissions.length,
          activeCount: activeSubmissions.length,
          revokedCount: revokedSubmissions.length,
          avgCompletionTimeMs,
        },
        questionDistributions,
        trends,
        submissions,
        auditLogs,
      });
    } catch (err) {
      return next(err);
    }
  });

  // Revoke a submission
  app.post('/api/admin/submissions/:id/revoke', requireOwner, async (req, res, next) => {
    try {
      const store = await getStore();
      const { id } = req.params;
      const reason =
        typeof req.body?.reason === 'string' && req.body.reason.trim()
          ? req.body.reason.trim().slice(0, 200)
          : 'Revoked by owner';

      const sub = await store.getSubmissionById(id);
      if (!sub) {
        return res.status(404).json({ error: 'Submission not found.' });
      }
      if (sub.status === 'revoked') {
        return res.status(409).json({ error: 'Submission is already revoked.' });
      }

      const nowIso = new Date(nowFn()).toISOString();
      await store.revokeSubmission({
        id,
        rollNumberNorm: sub.roll_number_norm,
        reason,
        nowIso,
        auditId: crypto.randomUUID(),
      });

      return res.json({ id, status: 'revoked', revokedAt: nowIso });
    } catch (err) {
      return next(err);
    }
  });

  // Restore a revoked submission
  app.post('/api/admin/submissions/:id/restore', requireOwner, async (req, res, next) => {
    try {
      const store = await getStore();
      const { id } = req.params;
      const sub = await store.getSubmissionById(id);

      if (!sub) {
        return res.status(404).json({ error: 'Submission not found.' });
      }
      if (sub.status === 'active') {
        return res.status(409).json({ error: 'Submission is already active.' });
      }

      const conflict = await store.hasConflictingActive({
        id,
        rollNumberNorm: sub.roll_number_norm,
        deviceId: sub.device_id,
      });

      if (conflict === 'roll') {
        return res.status(409).json({
          error: `Cannot restore: a newer active submission already exists for Roll Number ${sub.roll_number_norm}.`,
        });
      }
      if (conflict === 'device') {
        return res.status(409).json({
          error: 'Cannot restore: a newer active submission already exists for this browser device.',
        });
      }

      const nowIso = new Date(nowFn()).toISOString();
      await store.restoreSubmission({
        id,
        rollNumberNorm: sub.roll_number_norm,
        nowIso,
        auditId: crypto.randomUUID(),
      });

      return res.json({ id, status: 'active' });
    } catch (err) {
      return next(err);
    }
  });

  // Edit a submission's name or answers
  app.patch('/api/admin/submissions/:id', requireOwner, async (req, res, next) => {
    try {
      const store = await getStore();
      const { id } = req.params;
      const sub = await store.getSubmissionById(id);

      if (!sub) {
        return res.status(404).json({ error: 'Submission not found.' });
      }

      const { respondentName, answers } = req.body || {};
      if (!answers || typeof answers !== 'object' || Object.keys(answers).length === 0) {
        return res.status(400).json({ error: 'Valid answers object is required.' });
      }

      const cleanName =
        typeof respondentName === 'string' && respondentName.trim()
          ? respondentName.trim().slice(0, 80)
          : null;

      await store.updateSubmission({
        id,
        respondentName: cleanName,
        answers,
      });

      return res.json({ id, respondentName: cleanName, answers });
    } catch (err) {
      return next(err);
    }
  });

  // Export CSV
  app.get('/api/admin/export.csv', requireOwner, async (_req, res, next) => {
    try {
      const store = await getStore();
      const submissions = await store.listSubmissions();

      const header = [
        'id',
        'roll_number',
        'respondent_name',
        'status',
        'completion_time_ms',
        'created_at',
        'revoked_at',
        'revocation_reason',
        'answers_json',
      ].join(',');

      const lines = submissions.map((r) =>
        [
          r.id,
          r.rollNumber,
          r.respondentName || '',
          r.status,
          r.completionTimeMs,
          r.createdAt,
          r.revokedAt || '',
          r.revocationReason || '',
          JSON.stringify(r.answers),
        ]
          .map(escapeCsvCell)
          .join(',')
      );

      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="askit-survey-submissions.csv"');
      return res.send([header, ...lines].join('\n'));
    } catch (err) {
      return next(err);
    }
  });

  // Central error handler
  app.use((err, _req, res, _next) => {
    console.error('API Error:', err);
    res.status(500).json({ error: 'Internal server error.' });
  });

  return app;
}
