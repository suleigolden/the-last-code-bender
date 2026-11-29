import { useMemo, useState } from 'react';
import { LayoutGrid, Network } from 'lucide-react';
import { Skeleton } from '@/components/ui/skeleton';
import { useAllBenders } from '@/hooks/useBenders';
import { cn } from '@/lib/utils';
import { ClaimRankButton } from '@/components/claim/ClaimRankButton';
import { GridView } from './GridView';
import { NetworkView } from './network/NetworkView';

const FOUNDER_HANDLE = 'TheLastCodeBender';
const FOUNDER_DEFAULT_XP = 9999;
// The stats row is hidden until the community is big enough for the numbers to look good.
const MIN_BENDERS_FOR_STATS = 50;

type ViewMode = 'network' | 'grid';

const MODES: { id: ViewMode; label: string; icon: typeof Network }[] = [
  { id: 'network', label: 'Network View', icon: Network },
  { id: 'grid', label: 'Grid View', icon: LayoutGrid },
];

export const HallOfFamePage = () => {
  const { data: rows, isLoading, error, refetch } = useAllBenders();
  // The network needs room to be usable, so small screens start on the grid.
  const [mode, setMode] = useState<ViewMode>(() => (window.matchMedia('(max-width: 767px)').matches ? 'grid' : 'network'));

  const stats = useMemo(() => {
    if (!rows) return undefined;
    return {
      totalBenders: rows.length,
      skillsLive: rows.filter((b) => b.skill_live).length,
      openToWork: rows.filter((b) => b.open_to_work).length,
    };
  }, [rows]);

  const founderXp = rows?.find((r) => r.handle === FOUNDER_HANDLE)?.xp ?? FOUNDER_DEFAULT_XP;
  const retry = () => void refetch();

  const statCards: { label: string; value: number | string | undefined }[] = [
    { label: 'Total Benders', value: stats?.totalBenders },
    { label: 'Skills Live', value: stats?.skillsLive },
    { label: 'Open to Work', value: stats?.openToWork },
    { label: 'Rank Slots', value: 'Unlimited' },
  ];

  return (
    <div className="bg-lp-bg text-lp-text">
      <header className="relative overflow-hidden border-b border-white/5 px-5 pb-8 pt-10 sm:px-8 sm:pt-12">
        <div className="pointer-events-none absolute -top-40 left-1/2 h-[420px] w-[820px] -translate-x-1/2 bg-[radial-gradient(ellipse,rgb(0_217_245/0.08),transparent_65%)]" />
        <div className="relative mx-auto max-w-7xl space-y-4">
          <p className="font-mono text-sm tracking-wider text-lp-cyan">{'// THE DEVELOPER UNIVERSE'}</p>
          <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl">The Hall of Fame</h1>
          <div className="max-w-2xl space-y-2 text-base leading-relaxed text-lp-muted">
            <p className="text-lp-text">Every profession. Every developer. One connected ecosystem.</p>
            <p>Claim your rank, publish your coding skill, and build a legacy that developers around the world can use.</p>
          </div>
          <ClaimRankButton className="inline-flex items-center gap-2 rounded-md bg-lp-cyan px-5 py-2.5 text-sm font-semibold text-lp-bg transition hover:bg-lp-cyan/85 hover:shadow-[0_0_28px_rgb(0_217_245/0.35)]">
            Claim Your Rank
          </ClaimRankButton>

          {(stats?.totalBenders ?? 0) >= MIN_BENDERS_FOR_STATS && (
          <dl className="grid max-w-3xl grid-cols-2 gap-x-8 gap-y-4 pt-2 sm:grid-cols-4">
            {statCards.map(({ label, value }) => (
              <div key={label}>
                <dd className="font-mono text-2xl font-bold tabular-nums">
                  {value === undefined ? (
                    error ? '—' : <Skeleton className="h-7 w-14 bg-white/10" />
                  ) : typeof value === 'number' ? (
                    value.toLocaleString()
                  ) : (
                    value
                  )}
                </dd>
                <dt className="mt-1 text-xs text-lp-muted">{label}</dt>
              </div>
            ))}
          </dl>
          )}
        </div>
      </header>

      <section className="px-5 py-6 sm:px-8">
        <div className="mx-auto max-w-7xl space-y-5">
          <div className="flex items-center justify-between gap-3">
            <p className="hidden font-mono text-xs text-lp-muted sm:block">
              {mode === 'network' ? '// click a profession to expand · click the founder to reset' : '// every rank, as a list'}
            </p>
            <div role="tablist" aria-label="View mode" className="ml-auto inline-flex rounded-lg border border-white/10 bg-lp-panel p-1">
              {MODES.map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  role="tab"
                  type="button"
                  aria-selected={mode === id}
                  onClick={() => setMode(id)}
                  className={cn(
                    'inline-flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-xs transition-colors',
                    mode === id ? 'bg-lp-cyan/15 text-lp-cyan' : 'text-lp-muted hover:text-lp-text',
                  )}
                >
                  <Icon className="h-3.5 w-3.5" />
                  {label}
                </button>
              ))}
            </div>
          </div>

          {mode === 'network' ? (
            <NetworkView rows={rows} isLoading={isLoading} error={error} onRetry={retry} founderXp={founderXp} />
          ) : (
            <GridView rows={rows} isLoading={isLoading} error={error} onRetry={retry} />
          )}
        </div>
      </section>
    </div>
  );
};
