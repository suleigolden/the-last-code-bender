import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';

export interface InstallStats {
  handle: string;
  totals: { installs: number; unique_clients: number; profile: number; repo: number };
  last_7d: number;
  last_30d: number;
  daily: { date: string; installs: number }[];
  per_skill: { skill: string; source: 'profile' | 'repo'; installs: number; unique_clients: number }[];
}

/** Owner-only: the API returns 403 for anyone but the CodeBender who owns the handle. */
export function useInstallStats(handle: string | undefined) {
  return useQuery({
    queryKey: ['install-stats', handle],
    queryFn: () => api.get<InstallStats>(`/api/skills/${handle}/install-stats`),
    enabled: !!handle,
    staleTime: 60 * 1000,
    retry: false,
  });
}
