-- AskIT AI Usage & Privacy Survey — Supabase PostgreSQL Schema
-- Run this once in your Supabase SQL Editor before deploying or using Supabase storage.

CREATE TABLE IF NOT EXISTS public.submissions (
  id UUID PRIMARY KEY,
  survey_id TEXT NOT NULL,
  roll_number_norm TEXT NOT NULL,
  respondent_name TEXT,
  device_id TEXT NOT NULL,
  answers JSONB NOT NULL,
  completion_time_ms INTEGER NOT NULL,
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'revoked')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  revocation_reason TEXT
);

-- Enforce one active submission per Roll Number & per Browser Device
CREATE UNIQUE INDEX IF NOT EXISTS idx_active_roll_number
  ON public.submissions (roll_number_norm)
  WHERE status = 'active';

CREATE UNIQUE INDEX IF NOT EXISTS idx_active_device_id
  ON public.submissions (device_id)
  WHERE status = 'active';

CREATE INDEX IF NOT EXISTS idx_submissions_created_at
  ON public.submissions (created_at DESC);

-- Server-side Owner Console lockout state (5 attempts -> 45-minute cooldown)
CREATE TABLE IF NOT EXISTS public.admin_auth_state (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  failed_attempts INTEGER NOT NULL DEFAULT 0,
  locked_until BIGINT
);

INSERT INTO public.admin_auth_state (id, failed_attempts, locked_until)
VALUES (1, 0, NULL)
ON CONFLICT (id) DO NOTHING;

-- Immutable revocation/restoration audit trail
CREATE TABLE IF NOT EXISTS public.audit_log (
  id UUID PRIMARY KEY,
  submission_id UUID NOT NULL REFERENCES public.submissions(id) ON DELETE CASCADE,
  roll_number_norm TEXT NOT NULL,
  action TEXT NOT NULL CHECK (action IN ('revoked', 'restored')),
  reason TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_log_created_at
  ON public.audit_log (created_at DESC);

-- Lock down all tables from direct browser/anon access; server uses SUPABASE_SERVICE_ROLE_KEY
ALTER TABLE public.submissions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.admin_auth_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_log ENABLE ROW LEVEL SECURITY;
