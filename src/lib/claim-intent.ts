import { DISCIPLINE_RANK_SUFFIX } from '@/lib/code-bender-names';

const KEY = 'claim:intent';

/** The rank a visitor picked before signing in. Kept in sessionStorage so it survives the GitHub OAuth redirect. */
export interface ClaimIntent {
  discipline: string;
  /** Full rank name, e.g. FirstFrontendBender */
  rankName: string;
}

export function saveClaimIntent(intent: ClaimIntent): void {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(intent));
  } catch {
    // storage can be blocked; the user can still pick a rank on the dashboard
  }
}

export function readClaimIntent(): ClaimIntent | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Partial<ClaimIntent>;
    if (typeof v.discipline !== 'string' || typeof v.rankName !== 'string') return null;
    if (!DISCIPLINE_RANK_SUFFIX[v.discipline] || !v.rankName.endsWith(DISCIPLINE_RANK_SUFFIX[v.discipline])) return null;
    return { discipline: v.discipline, rankName: v.rankName };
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

/** FirstFrontendBender -> First. This is the part the registration form asks for. */
export function rankPrefix(intent: ClaimIntent): string {
  return intent.rankName.slice(0, intent.rankName.length - DISCIPLINE_RANK_SUFFIX[intent.discipline].length);
}
