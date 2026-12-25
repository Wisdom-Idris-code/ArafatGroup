import { apiRequest, setCsrfToken } from './api';

// Admin authentication moved from a localStorage Bearer token to an httpOnly
// session cookie. `getAdminToken` remains as a presence helper for the admin
// pages so they render and let the API decide (401 redirects to /admin/login).
const COOKIE_SENTINEL = 'cookie';

export function getAdminToken(): string | null {
  return COOKIE_SENTINEL;
}

export function clearAdminToken(): void {
  // No client-side token exists to clear. The session cookie is httpOnly.
}

export async function signOutAdmin(): Promise<void> {
  try {
    await apiRequest('/admin/auth/logout', { method: 'POST' });
  } catch {
    // Signing out locally is still allowed when the API session is gone.
  }
  setCsrfToken(null);
  clearAdminToken();
}
