import { describe, it, expect, beforeEach } from 'vitest';
import request from 'supertest';
import { createDatabase } from './db.js';
import { createApp } from './app.js';
import { hashPasscode, LOCKOUT_DURATION_MS } from './auth.js';

describe('Survey API & Security Integration', () => {
  let db;
  let now;
  let app;
  const TEST_PASSCODE = 'test-secret-pass-2026';

  beforeEach(() => {
    db = createDatabase(':memory:');
    now = 1_700_000_000_000;
    app = createApp({
      db,
      passcodeHash: hashPasscode(TEST_PASSCODE),
      sessionSecret: 'unit-test-session-secret-1234567890',
      nowFn: () => now,
    });
  });

  it('enforces one active submission per normalized roll number and browser device', async () => {
    const first = await request(app).post('/api/survey/submit').send({
      surveyId: 'cohort-pulse-2026',
      rollNumber: ' cs26b001 ',
      respondentName: 'Aarav',
      deviceId: 'device-token-aaaa-1111',
      answers: { q1_learning_pace: 'well_calibrated' },
      completionTimeMs: 42000,
    });

    expect(first.status).toBe(201);
    expect(first.body.status).toBe('active');

    // Status check confirms device already submitted without leaking answers
    const statusRes = await request(app)
      .get('/api/survey/status')
      .query({ deviceId: 'device-token-aaaa-1111' });
    expect(statusRes.status).toBe(200);
    expect(statusRes.body).toEqual({ alreadySubmitted: true });

    // Same roll number (different casing/spaces, different device) is blocked
    const dupRoll = await request(app).post('/api/survey/submit').send({
      rollNumber: 'CS26B001',
      deviceId: 'device-token-bbbb-2222',
      answers: { q1_learning_pace: 'too_slow' },
    });
    expect(dupRoll.status).toBe(409);

    // Different roll number, same device is blocked
    const dupDevice = await request(app).post('/api/survey/submit').send({
      rollNumber: 'CS26B002',
      deviceId: 'device-token-aaaa-1111',
      answers: { q1_learning_pace: 'too_slow' },
    });
    expect(dupDevice.status).toBe(409);
  });

  it('enforces 5 failed passcode attempts followed by a 45-minute lockout', async () => {
    for (let i = 1; i <= 4; i++) {
      const res = await request(app)
        .post('/api/admin/auth/login')
        .send({ passcode: 'wrong-pass' });
      expect(res.status).toBe(401);
      expect(res.body.locked).toBe(false);
      expect(res.body.failedAttempts).toBe(i);
      expect(res.body.attemptsRemaining).toBe(5 - i);
    }

    // 5th failed attempt triggers 45-minute lockout
    const fifth = await request(app)
      .post('/api/admin/auth/login')
      .send({ passcode: 'wrong-pass' });
    expect(fifth.status).toBe(429);
    expect(fifth.body.locked).toBe(true);
    expect(fifth.body.remainingMs).toBe(LOCKOUT_DURATION_MS);

    // Even the correct passcode is rejected during the 45-minute lockout
    now += 10 * 60 * 1000; // +10 minutes
    const duringLockout = await request(app)
      .post('/api/admin/auth/login')
      .send({ passcode: TEST_PASSCODE });
    expect(duringLockout.status).toBe(429);
    expect(duringLockout.body.locked).toBe(true);
    expect(duringLockout.body.remainingMs).toBe(35 * 60 * 1000);

    // After 45 minutes have elapsed, login succeeds
    now += 36 * 60 * 1000;
    const afterLockout = await request(app)
      .post('/api/admin/auth/login')
      .send({ passcode: TEST_PASSCODE });
    expect(afterLockout.status).toBe(200);
    expect(afterLockout.body.authenticated).toBe(true);
  });

  it('supports owner revocation, eligibility restoration, conflict-guarded restore, and CSV export', async () => {
    const loginRes = await request(app)
      .post('/api/admin/auth/login')
      .send({ passcode: TEST_PASSCODE });
    const cookie = loginRes.headers['set-cookie'];

    const submitRes = await request(app).post('/api/survey/submit').send({
      rollNumber: 'CS26B099',
      respondentName: 'Diya',
      deviceId: 'device-token-cccc-3333',
      answers: { q1_learning_pace: 'well_calibrated' },
      completionTimeMs: 30000,
    });
    const subId = submitRes.body.id;

    // Revoke submission
    const revokeRes = await request(app)
      .post(`/api/admin/submissions/${subId}/revoke`)
      .set('Cookie', cookie)
      .send({ reason: 'Entered wrong option' });
    expect(revokeRes.status).toBe(200);
    expect(revokeRes.body.status).toBe('revoked');

    // Analytics excludes revoked from activeCount
    const analytics1 = await request(app).get('/api/admin/analytics').set('Cookie', cookie);
    expect(analytics1.body.summary.activeCount).toBe(0);
    expect(analytics1.body.summary.revokedCount).toBe(1);
    expect(analytics1.body.auditLogs).toHaveLength(1);

    // Respondent is eligible again and submits a fresh response
    const resubmitRes = await request(app).post('/api/survey/submit').send({
      rollNumber: 'CS26B099',
      respondentName: 'Diya',
      deviceId: 'device-token-cccc-3333',
      answers: { q1_learning_pace: 'slightly_fast' },
      completionTimeMs: 25000,
    });
    expect(resubmitRes.status).toBe(201);

    // Restoring the old revoked submission must fail (409) because an active one exists
    const restoreBlocked = await request(app)
      .post(`/api/admin/submissions/${subId}/restore`)
      .set('Cookie', cookie);
    expect(restoreBlocked.status).toBe(409);

    // CSV export returns valid header and rows
    const csvRes = await request(app).get('/api/admin/export.csv').set('Cookie', cookie);
    expect(csvRes.status).toBe(200);
    expect(csvRes.text).toContain('roll_number');
    expect(csvRes.text).toContain('CS26B099');

    // Edit the active submission's name & answers
    const editRes = await request(app)
      .patch(`/api/admin/submissions/${resubmitRes.body.id}`)
      .set('Cookie', cookie)
      .send({
        respondentName: 'Diya Updated',
        answers: { q1_ai_frequency: 'multiple_daily' },
      });
    expect(editRes.status).toBe(200);
    expect(editRes.body.respondentName).toBe('Diya Updated');
  });
});
