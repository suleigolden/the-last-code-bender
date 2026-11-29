import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api-client';
import type { SkillBundleSummary } from '@/lib/skill-install';

export function useSkillBundle(handle: string | undefined) {
  return useQuery({
    queryKey: ['skill-bundle', handle],
    queryFn: () => api.get<SkillBundleSummary>(`/api/skills/${handle}/bundle`),
    enabled: !!handle,
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}
