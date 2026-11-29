const DEVICE_TOKEN_KEY = 'pb_survey_device_id_v1';
const COMPLETED_FLAG_KEY = 'pb_survey_completed_v1';

export function getOrCreateDeviceToken(): string {
  try {
    const existing = window.localStorage.getItem(DEVICE_TOKEN_KEY);
    if (existing && existing.length >= 16) {
      return existing;
    }
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `dev-${Date.now()}-${Math.random().toString(36).slice(2, 12)}`;
    window.localStorage.setItem(DEVICE_TOKEN_KEY, generated);
    return generated;
  } catch {
    return `ephemeral-${Date.now()}`;
  }
}

export function markLocalCompleted(rollNumber: string): void {
  try {
    window.localStorage.setItem(
      COMPLETED_FLAG_KEY,
      JSON.stringify({ completed: true, rollNumber, at: new Date().toISOString() })
    );
  } catch {
    // Ignore storage quota errors
  }
}

export function clearLocalCompleted(): void {
  try {
    window.localStorage.removeItem(COMPLETED_FLAG_KEY);
  } catch {
    // Ignore
  }
}
