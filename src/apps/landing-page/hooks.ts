import { useMemo } from 'react';
import { useAuth } from '@/contexts/AuthContext';
import { useAllBenders } from '@/hooks/useBenders';

/** Where "claim a rank" style calls to action should send the visitor. */
export function useClaimHref(): string {
  const { user } = useAuth();
  return user ? '/dashboard' : '/login';
}

/** Real registry numbers derived from the benders API. `undefined` while loading or on error. */
export function useLandingStats() {
  const { data: benders, isLoading, isError } = useAllBenders();

  const stats = useMemo(() => {
    if (!benders) return undefined;
    return {
      developers: benders.length,
      skills: benders.filter((b) => b.skill_live).length,
      disciplines: new Set(benders.filter((b) => b.discipline !== 'Founder').map((b) => b.discipline)).size,
      installs: benders.reduce((sum, b) => sum + (b.skill_downloads ?? 0), 0),
    };
  }, [benders]);

  return { benders, stats, isLoading, isError };
}
