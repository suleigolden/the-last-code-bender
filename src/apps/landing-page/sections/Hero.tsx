import { Suspense, lazy, type CSSProperties } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Trophy } from 'lucide-react';
import type { BenderRow } from '@/types/database';
// import { useCountUp } from '../components/useCountUp';
import { ClaimRankButton } from '@/components/claim/ClaimRankButton';
import { useLandingStats } from '../hooks';

const DeveloperUniverse = lazy(() => import('../universe/DeveloperUniverse'));
const NO_BENDERS: BenderRow[] = [];

const delay = (ms: number) => ({ '--lp-delay': `${ms}ms` }) as CSSProperties;

// function Stat({ value, label, loading }: { value: number | undefined; label: string; loading: boolean }) {
//   const shown = useCountUp(value);
//   return (
//     <div>
//       <p className="font-mono text-2xl font-bold tabular-nums text-lp-text">
//         {shown !== undefined ? (
//           shown.toLocaleString()
//         ) : loading ? (
//           <span className="inline-block h-6 w-10 animate-pulse rounded bg-white/10" />
//         ) : (
//           '—'
//         )}
//       </p>
//       <p className="mt-1 text-xs leading-snug text-lp-muted">{label}</p>
//     </div>
//   );
// }

export function Hero() {
  const { benders } = useLandingStats();

  return (
    <section className="relative overflow-hidden">
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_72%_45%,#10151B_0%,transparent_60%)]" />

      <Suspense fallback={null}>
        <DeveloperUniverse benders={benders ?? NO_BENDERS} />
      </Suspense>

      {/* Keeps copy readable wherever orbits pass behind it */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-lp-bg via-lp-bg/70 to-transparent lg:w-[52%]" />

      <div className="pointer-events-none relative z-10 mx-auto flex max-w-7xl flex-col px-5 sm:px-8 lg:min-h-[640px] lg:flex-row lg:items-center">
        <div className="w-full pb-8 pt-16 sm:pt-20 lg:w-[45%] lg:py-16">
          <p className="lp-fade-up font-mono text-sm text-lp-cyan" style={delay(0)}>
            <span className="mr-2 text-lp-muted">{'>_'}</span>
            {'// Turn your GitHub profile into an AI coding skill'}
          </p>

          <h1
            className="lp-fade-up mt-6 text-[clamp(2.6rem,5.4vw,4.75rem)] font-extrabold leading-[1.02] tracking-tight text-lp-text"
            style={delay(100)}
          >
            Your code.
            <br />
            Your identity.
            <br />
            <span className="text-lp-cyan">Your legacy.</span>
          </h1>

          <p className="lp-fade-up mt-6 max-w-xl text-base leading-relaxed text-lp-muted" style={delay(220)}>
            Turn your GitHub profile into an installable Claude Code Skill. Claim your rank, share your coding
            style with the world, and empower developers to build with AI inspired by the way you write code.
          </p>

          <div className="lp-fade-up mt-8 flex flex-col gap-3 sm:flex-row" style={delay(340)}>
            <ClaimRankButton
              className="pointer-events-auto inline-flex items-center justify-center gap-2 rounded-md bg-lp-cyan px-6 py-3 text-sm font-semibold text-lp-bg transition hover:bg-lp-cyan/85 hover:shadow-[0_0_28px_rgb(0_217_245/0.35)]"
            >
              Claim Your Rank
              <ArrowRight className="h-4 w-4" />
            </ClaimRankButton>
            <Link
              to="/hall-of-fame"
              className="pointer-events-auto inline-flex items-center justify-center gap-2 rounded-md border border-white/10 bg-lp-panel/80 px-6 py-3 text-sm font-medium text-lp-text transition hover:border-lp-cyan/40 hover:bg-lp-panel"
            >
              <Trophy className="h-4 w-4 text-lp-cyan" />
              Explore Hall of Fame
            </Link>
          </div>

          {/* <div className="lp-fade-up mt-10 grid max-w-xl grid-cols-2 gap-x-6 gap-y-5 sm:grid-cols-4" style={delay(460)}>
            <Stat value={stats?.developers} label="Registered Developers" loading={isLoading} />
            <Stat value={stats?.skills} label="Published Skills" loading={isLoading} />
            <Stat value={stats?.disciplines} label="Developer Disciplines" loading={isLoading} />
            <Stat value={stats?.installs} label="Skill Installations" loading={isLoading} />
          </div> */}
        </div>

        {/* Room for the universe on stacked (tablet / mobile) layouts */}
        <div className="h-[400px] w-full shrink-0 lg:hidden" />
      </div>
    </section>
  );
}
