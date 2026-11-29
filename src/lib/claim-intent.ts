import { HANDLE_SUFFIX, handlePrefixOnly } from '@/apps/dash-board/registration-handle';

const KEY = 'claim:intent';

/** The name a visitor picked before signing in. Kept in sessionStorage so it survives the GitHub OAuth redirect. */
export interface ClaimIntent {
  discipline: string;
  /** Full CodeBender name, e.g. GoldenCodeBender */
  handle: string;
}

export function saveClaimIntent(intent: ClaimIntent): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(intent));
  } catch {
    // storage can be blocked; the user can still type a name on the dashboard
  }
}

export function readClaimIntent(): ClaimIntent | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<ClaimIntent>;
    if (typeof v.discipline !== 'string' || typeof v.handle !== 'string') return null;
    if (!v.handle.endsWith(HANDLE_SUFFIX) || v.handle.length <= HANDLE_SUFFIX.length) return null;
    return { discipline: v.discipline, handle: v.handle };
  } catch {
    return null;
  }
}

export function clearClaimIntent(): void {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

/** GoldenCodeBender -> Golden. This is what the registration form asks for. */
export function namePart(intent: ClaimIntent): string {
  return handlePrefixOnly(intent.handle);
}
