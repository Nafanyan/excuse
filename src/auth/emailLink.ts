/**
 * Links from emails (registration, forgotten password) sign the person in without a password.
 * The mark survives reloads, so the app stays on /set-password until they choose one.
 */
const KEY = 'excuse.mustSetPassword';
let failed = false;

/** Must run before supabase-js and the router, both of which rewrite the hash. */
export function captureEmailLink(hash: string): void {
  const p = new URLSearchParams(hash.replace(/^#/, ''));
  if (p.has('access_token') && ['invite', 'signup', 'magiclink', 'recovery'].includes(p.get('type') ?? '')) localStorage.setItem(KEY, '1');
  failed = p.has('error_code') || p.has('error');
}

export const mustSetPassword = () => localStorage.getItem(KEY) === '1';
export const clearMustSetPassword = () => localStorage.removeItem(KEY);
export const linkFailed = () => failed;
