export const POST_VERIFICATION_RETURN_KEY = "postVerificationReturnTo";

export type AuthEmailPurpose = "verification" | "passwordReset";

const resendDelay = 60_000;
const resendDeadlines = new Map<string, number>();

function resendKey(purpose: AuthEmailPurpose, email: string) {
  return `${purpose}ResendUntil:${email.trim().toLowerCase()}`;
}

export function recordAuthEmailRequest(purpose: AuthEmailPurpose, email: string) {
  const key = resendKey(purpose, email);
  const deadline = Date.now() + resendDelay;
  try {
    sessionStorage.setItem(key, String(deadline));
  } catch {
    resendDeadlines.set(key, deadline);
  }
}

export function authEmailResendSeconds(purpose: AuthEmailPurpose, email: string) {
  const key = resendKey(purpose, email);
  let deadline = resendDeadlines.get(key) ?? 0;
  try {
    deadline = Math.max(deadline, Number(sessionStorage.getItem(key)) || 0);
  } catch {
    // The current tab can still count down when browser storage is unavailable.
  }
  return Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
}

export function isInternalPath(value: string | null): value is string {
  return Boolean(value && value.startsWith("/") && !value.startsWith("//") && !/^\/[\\/]/.test(value));
}

export function savePostVerificationReturn(path: string) {
  if (!isInternalPath(path)) return;
  try { localStorage.setItem(POST_VERIFICATION_RETURN_KEY, path); } catch { return; }
}

export function consumePostVerificationReturn() {
  try {
    const value = localStorage.getItem(POST_VERIFICATION_RETURN_KEY);
    localStorage.removeItem(POST_VERIFICATION_RETURN_KEY);
    return isInternalPath(value) ? value : "/";
  } catch { return "/"; }
}
