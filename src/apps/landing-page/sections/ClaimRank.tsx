import { Suspense, lazy, useRef, type MouseEvent } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Bot, Code2, Layers, Server, ShieldCheck, TestTube2, Workflow, type LucideIcon } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';
import { useAllBenders } from '@/hooks/useBenders';
import { useIsMobile } from '@/hooks/use-mobile';
import { Skeleton } from '@/components/ui/skeleton';
import { useLandingStats } from '../hooks';
import { DISCIPLINES } from '../universe/tech';

const NetworkView = lazy(() =>
  import('@/apps/hall-of-fame/network/NetworkView').then((m) => ({ default: m.NetworkView })),
);

const FOUNDER_HANDLE = 'TheLastCodeBender';
const FOUNDER_DEFAULT_XP = 9999;

const META: Record<string, { icon: LucideIcon; blurb: string }> = {
  Frontend: { icon: Code2, blurb: 'Interfaces, design systems and the web platform.' },
  Backend: { icon: Server, blurb: 'APIs, data and the services behind the product.' },
  FullStack: { icon: Layers, blurb: 'End to end, from database to pixel.' },
  Security: { icon: ShieldCheck, blurb: 'Hardening systems and breaking assumptions.' },
  AI: { icon: Bot, blurb: 'Models, agents and applied machine learning.' },
  DevOps: { icon: Workflow, blurb: 'Pipelines, infrastructure and reliability.' },
  QA: { icon: TestTube2, blurb: 'Quality, test strategy and release confidence.' },
};

function DisciplineCard({ name, count }: { name: string; count: number | undefined }) {
  const ref = useRef<HTMLAnchorElement>(null);
  const { icon: Icon, blurb } = META[name];

  const onMove = (e: MouseEvent) => {
    const el = ref.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--mx', `${e.clientX - r.left}px`);
    el.style.setProperty('--my', `${e.clientY - r.top}px`);
  };

  return (
    <Link
      ref={ref}
      to="/hall-of-fame"
      onMouseMove={onMove}
      className="group relative flex h-full flex-col gap-4 overflow-hidden rounded-lg border border-white/[0.07] bg-lp-panel p-5 transition duration-300 hover:-translate-y-1 hover:border-lp-cyan/40"
    >
      <span className="lp-card-spot pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-300 group-hover:opacity-100" />
      <Icon className="relative h-6 w-6 text-lp-cyan" />
      <div className="relative space-y-1.5">
        <h3 className="font-mono text-base font-semibold text-lp-text">{name}</h3>
        <p className="text-sm leading-relaxed text-lp-muted">{blurb}</p>
      </div>
      <p className="relative mt-auto font-mono text-xs text-lp-muted">
        <span className="text-lp-cyan">{count ?? '—'}</span> claimed · open slots
      </p>
    </Link>
  );
}

export function ClaimRank() {
  const { benders } = useLandingStats();
  const { data: rows, isLoading, error, refetch } = useAllBenders();
  const isMobile = useIsMobile();
  const countFor = (d: string) => benders?.filter((b) => b.discipline === d).length;
  const founderXp = rows?.find((b) => b.handle === FOUNDER_HANDLE)?.xp ?? FOUNDER_DEFAULT_XP;

  return (
    <section className="border-t border-white/5 px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-7xl space-y-12">
        <Reveal>
          <SectionHeading
            eyebrow="claim-your-rank"
            title="Pick a discipline. Make the rank yours."
            description="Ranks are unlimited across every discipline. Choose an open slot, register from the dashboard, and your rank is yours forever."
          />
        </Reveal>

        {isMobile ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {DISCIPLINES.map((d, i) => (
              <Reveal key={d} delay={i * 60}>
                <DisciplineCard name={d} count={countFor(d)} />
              </Reveal>
            ))}
          </div>
        ) : (
          <Suspense fallback={<Skeleton className="h-[min(78vh,780px)] min-h-[520px] w-full rounded-xl bg-white/5" />}>
            <NetworkView
              rows={rows}
              isLoading={isLoading}
              error={error}
              onRetry={() => void refetch()}
              founderXp={founderXp}
            />
          </Suspense>
        )}

        <Link
          to="/hall-of-fame"
          className="inline-flex items-center gap-2 font-mono text-sm text-lp-cyan transition hover:gap-3"
        >
          Open the full Hall of Fame <ArrowRight className="h-4 w-4" />
        </Link>
      </div>
    </section>
  );
}
