import { createClient } from '@supabase/supabase-js';

export function createSqliteStore(db) {
  return {
    kind: 'sqlite',

    async hasActiveDevice(deviceId) {
      const row = db
        .prepare("SELECT id FROM submissions WHERE device_id = ? AND status = 'active' LIMIT 1")
        .get(deviceId);
      return Boolean(row);
    },

    async hasActiveRoll(rollNumberNorm) {
      const row = db
        .prepare(
          "SELECT id FROM submissions WHERE roll_number_norm = ? AND status = 'active' LIMIT 1"
        )
        .get(rollNumberNorm);
      return Boolean(row);
    },

    async insertSubmission(record) {
      try {
        db.prepare(
          `INSERT INTO submissions (
            id, survey_id, roll_number_norm, respondent_name, device_id,
            answers_json, completion_time_ms, status, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?)`
        ).run(
          record.id,
          record.surveyId,
          record.rollNumberNorm,
          record.respondentName,
          record.deviceId,
          JSON.stringify(record.answers),
          record.completionTimeMs,
          record.createdAt
        );
      } catch (err) {
        if (String(err?.message || '').includes('UNIQUE constraint failed')) {
          const conflictErr = new Error('DUPLICATE_SUBMISSION');
          conflictErr.code = 'DUPLICATE_SUBMISSION';
          throw conflictErr;
        }
        throw err;
      }
    },

    async getAuthState(now) {
      const row = db
        .prepare('SELECT failed_attempts, locked_until FROM admin_auth_state WHERE id = 1')
        .get();
      if (row?.locked_until && now >= row.locked_until) {
        db.prepare(
          'UPDATE admin_auth_state SET failed_attempts = 0, locked_until = NULL WHERE id = 1'
        ).run();
        return { failedAttempts: 0, lockedUntil: null };
      }
      return {
        failedAttempts: row?.failed_attempts ?? 0,
        lockedUntil: row?.locked_until ?? null,
      };
    },

    async updateAuthState(failedAttempts, lockedUntil) {
      db.prepare(
        'UPDATE admin_auth_state SET failed_attempts = ?, locked_until = ? WHERE id = 1'
      ).run(failedAttempts, lockedUntil);
    },

    async listSubmissions() {
      const rows = db
        .prepare(
          `SELECT id, survey_id, roll_number_norm, respondent_name, device_id,
                  answers_json, completion_time_ms, status, created_at, revoked_at, revocation_reason
           FROM submissions
           ORDER BY created_at DESC`
        )
        .all();

      return rows.map((r) => ({
        id: r.id,
        surveyId: r.survey_id,
        rollNumber: r.roll_number_norm,
        respondentName: r.respondent_name,
        deviceId: r.device_id,
        answers: JSON.parse(r.answers_json),
        completionTimeMs: r.completion_time_ms,
        status: r.status,
        createdAt: r.created_at,
        revokedAt: r.revoked_at,
        revocationReason: r.revocation_reason,
      }));
    },

    async listAuditLogs() {
      return db
        .prepare(
          `SELECT id, submission_id, roll_number_norm, action, reason, created_at
           FROM audit_log
           ORDER BY created_at DESC
           LIMIT 100`
        )
        .all()
        .map((a) => ({
          id: a.id,
          submissionId: a.submission_id,
          rollNumber: a.roll_number_norm,
          action: a.action,
          reason: a.reason,
          createdAt: a.created_at,
        }));
    },

    async getSubmissionById(id) {
      return (
        db
          .prepare('SELECT id, roll_number_norm, device_id, status FROM submissions WHERE id = ?')
          .get(id) || null
      );
    },

    async revokeSubmission({ id, rollNumberNorm, reason, nowIso, auditId }) {
      db.prepare(
        "UPDATE submissions SET status = 'revoked', revoked_at = ?, revocation_reason = ? WHERE id = ?"
      ).run(nowIso, reason, id);

      db.prepare(
        "INSERT INTO audit_log (id, submission_id, roll_number_norm, action, reason, created_at) VALUES (?, ?, ?, 'revoked', ?, ?)"
      ).run(auditId, id, rollNumberNorm, reason, nowIso);
    },

    async hasConflictingActive({ id, rollNumberNorm, deviceId }) {
      const conflictRoll = db
        .prepare(
          "SELECT id FROM submissions WHERE roll_number_norm = ? AND status = 'active' AND id != ? LIMIT 1"
        )
        .get(rollNumberNorm, id);
      if (conflictRoll) return 'roll';

      const conflictDevice = db
        .prepare(
          "SELECT id FROM submissions WHERE device_id = ? AND status = 'active' AND id != ? LIMIT 1"
        )
        .get(deviceId, id);
      if (conflictDevice) return 'device';

      return null;
    },

    async restoreSubmission({ id, rollNumberNorm, nowIso, auditId }) {
      db.prepare(
        "UPDATE submissions SET status = 'active', revoked_at = NULL, revocation_reason = NULL WHERE id = ?"
      ).run(id);

      db.prepare(
        "INSERT INTO audit_log (id, submission_id, roll_number_norm, action, reason, created_at) VALUES (?, ?, ?, 'restored', 'Restored by owner', ?)"
      ).run(auditId, id, rollNumberNorm, nowIso);
    },

    async updateSubmission({ id, respondentName, answers }) {
      db.prepare(
        'UPDATE submissions SET respondent_name = ?, answers_json = ? WHERE id = ?'
      ).run(respondentName, JSON.stringify(answers), id);
    },
  };
}

export function createSupabaseStore({ url, serviceRoleKey }) {
  const supabase = createClient(url, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  return {
    kind: 'supabase',

    async hasActiveDevice(deviceId) {
      const { data, error } = await supabase
        .from('submissions')
        .select('id')
        .eq('device_id', deviceId)
        .eq('status', 'active')
        .limit(1);
      if (error) throw error;
      return Boolean(data && data.length > 0);
    },

    async hasActiveRoll(rollNumberNorm) {
      const { data, error } = await supabase
        .from('submissions')
        .select('id')
        .eq('roll_number_norm', rollNumberNorm)
        .eq('status', 'active')
        .limit(1);
      if (error) throw error;
      return Boolean(data && data.length > 0);
    },

    async insertSubmission(record) {
      const { error } = await supabase.from('submissions').insert({
        id: record.id,
        survey_id: record.surveyId,
        roll_number_norm: record.rollNumberNorm,
        respondent_name: record.respondentName,
        device_id: record.deviceId,
        answers: record.answers,
        completion_time_ms: record.completionTimeMs,
        status: 'active',
        created_at: record.createdAt,
      });

      if (error) {
        if (error.code === '23505') {
          const conflictErr = new Error('DUPLICATE_SUBMISSION');
          conflictErr.code = 'DUPLICATE_SUBMISSION';
          throw conflictErr;
        }
        throw error;
      }
    },

    async getAuthState(now) {
      const { data, error } = await supabase
        .from('admin_auth_state')
        .select('failed_attempts, locked_until')
        .eq('id', 1)
        .maybeSingle();
      if (error) throw error;

      if (!data) {
        await supabase
          .from('admin_auth_state')
          .upsert({ id: 1, failed_attempts: 0, locked_until: null });
        return { failedAttempts: 0, lockedUntil: null };
      }

      if (data.locked_until && now >= Number(data.locked_until)) {
        await supabase
          .from('admin_auth_state')
          .update({ failed_attempts: 0, locked_until: null })
          .eq('id', 1);
        return { failedAttempts: 0, lockedUntil: null };
      }

      return {
        failedAttempts: data.failed_attempts ?? 0,
        lockedUntil: data.locked_until ? Number(data.locked_until) : null,
      };
    },

    async updateAuthState(failedAttempts, lockedUntil) {
      const { error } = await supabase
        .from('admin_auth_state')
        .upsert({ id: 1, failed_attempts: failedAttempts, locked_until: lockedUntil });
      if (error) throw error;
    },

    async listSubmissions() {
      const { data, error } = await supabase
        .from('submissions')
        .select(
          'id, survey_id, roll_number_norm, respondent_name, device_id, answers, completion_time_ms, status, created_at, revoked_at, revocation_reason'
        )
        .order('created_at', { ascending: false });
      if (error) throw error;

      return (data || []).map((r) => ({
        id: r.id,
        surveyId: r.survey_id,
        rollNumber: r.roll_number_norm,
        respondentName: r.respondent_name,
        deviceId: r.device_id,
        answers: r.answers || {},
        completionTimeMs: r.completion_time_ms,
        status: r.status,
        createdAt: r.created_at,
        revokedAt: r.revoked_at,
        revocationReason: r.revocation_reason,
      }));
    },

    async listAuditLogs() {
      const { data, error } = await supabase
        .from('audit_log')
        .select('id, submission_id, roll_number_norm, action, reason, created_at')
        .order('created_at', { ascending: false })
        .limit(100);
      if (error) throw error;

      return (data || []).map((a) => ({
        id: a.id,
        submissionId: a.submission_id,
        rollNumber: a.roll_number_norm,
        action: a.action,
        reason: a.reason,
        createdAt: a.created_at,
      }));
    },

    async getSubmissionById(id) {
      const { data, error } = await supabase
        .from('submissions')
        .select('id, roll_number_norm, device_id, status')
        .eq('id', id)
        .maybeSingle();
      if (error) throw error;
      return data || null;
    },

    async revokeSubmission({ id, rollNumberNorm, reason, nowIso, auditId }) {
      const { error: updateErr } = await supabase
        .from('submissions')
        .update({ status: 'revoked', revoked_at: nowIso, revocation_reason: reason })
        .eq('id', id);
      if (updateErr) throw updateErr;

      const { error: auditErr } = await supabase.from('audit_log').insert({
        id: auditId,
        submission_id: id,
        roll_number_norm: rollNumberNorm,
        action: 'revoked',
        reason,
        created_at: nowIso,
      });
      if (auditErr) throw auditErr;
    },

    async hasConflictingActive({ id, rollNumberNorm, deviceId }) {
      const { data: rollData, error: rollErr } = await supabase
        .from('submissions')
        .select('id')
        .eq('roll_number_norm', rollNumberNorm)
        .eq('status', 'active')
        .neq('id', id)
        .limit(1);
      if (rollErr) throw rollErr;
      if (rollData && rollData.length > 0) return 'roll';

      const { data: devData, error: devErr } = await supabase
        .from('submissions')
        .select('id')
        .eq('device_id', deviceId)
        .eq('status', 'active')
        .neq('id', id)
        .limit(1);
      if (devErr) throw devErr;
      if (devData && devData.length > 0) return 'device';

      return null;
    },

    async restoreSubmission({ id, rollNumberNorm, nowIso, auditId }) {
      const { error: updateErr } = await supabase
        .from('submissions')
        .update({ status: 'active', revoked_at: null, revocation_reason: null })
        .eq('id', id);
      if (updateErr) throw updateErr;

      const { error: auditErr } = await supabase.from('audit_log').insert({
        id: auditId,
        submission_id: id,
        roll_number_norm: rollNumberNorm,
        action: 'restored',
        reason: 'Restored by owner',
        created_at: nowIso,
      });
      if (auditErr) throw auditErr;
    },

    async updateSubmission({ id, respondentName, answers }) {
      const { error } = await supabase
        .from('submissions')
        .update({ respondent_name: respondentName, answers })
        .eq('id', id);
      if (error) throw error;
    },
  };
}

export async function resolveStore({ db, env = process.env } = {}) {
  if (db) {
    return createSqliteStore(db);
  }
  if (env.SUPABASE_URL && env.SUPABASE_SERVICE_ROLE_KEY) {
    return createSupabaseStore({
      url: env.SUPABASE_URL,
      serviceRoleKey: env.SUPABASE_SERVICE_ROLE_KEY,
    });
  }
  if (env.VERCEL) {
    throw new Error(
      'Missing SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY environment variables on Vercel.'
    );
  }
  const { createDatabase } = await import('./db.js');
  return createSqliteStore(createDatabase(env.DB_PATH));
}
