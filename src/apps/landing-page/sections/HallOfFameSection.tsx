import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';
import { useLandingStats } from '../hooks';

const FEATURED_COUNT = 6;

export function HallOfFameSection() {
  const { benders, isLoading } = useLandingStats();
  const featured = useMemo(
    () => [...(benders ?? [])].sort((a, b) => b.xp - a.xp).slice(0, FEATURED_COUNT),
    [benders],
  );

  return (
    <section className="border-t border-white/5 bg-lp-panel/40 px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto max-w-7xl space-y-12">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-end sm:justify-between">
          <Reveal>
            <SectionHeading
              eyebrow="hall-of-fame"
              title="The developers who claimed their legacy"
              description="Every rank belongs to one developer, forever. Open a profile to see their stack and install their skill."
            />
          </Reveal>
          <Reveal delay={100}>
            <Link
              to="/hall-of-fame"
              className="group inline-flex items-center gap-2 font-mono text-sm text-lp-cyan"
            >
              View all
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </Reveal>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }, (_, i) => (
              <div key={i} className="h-28 animate-pulse rounded-lg bg-white/5" />
            ))}
          </div>
        ) : featured.length === 0 ? (
          <p className="font-mono text-sm text-lp-muted">{'// No ranks claimed yet — be the first.'}</p>
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {featured.map((b, i) => (
              <Reveal key={b.id} delay={i * 70}>
                <Link
                  to={`/benders/${b.discipline.toLowerCase()}/${b.handle}`}
                  className="group flex h-full items-center gap-4 rounded-lg border border-white/[0.07] bg-lp-bg p-4 transition duration-300 hover:-translate-y-1 hover:border-lp-cyan/40"
                >
                  {b.avatar_url ? (
                    <img
                      src={b.avatar_url}
                      alt=""
                      loading="lazy"
                      width={56}
                      height={56}
                      className="h-14 w-14 shrink-0 rounded-full border border-lp-cyan/40 object-cover"
                    />
                  ) : (
                    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-lp-cyan/40 bg-lp-panel font-mono text-lg text-lp-cyan">
                      {b.handle[0]?.toUpperCase()}
                    </span>
                  )}
                  <div className="min-w-0 space-y-1">
                    <p className="truncate font-mono text-sm font-semibold text-lp-text">{b.handle}</p>
                    <p className="font-mono text-xs text-lp-cyan">
                      {b.discipline} · rank #{b.rank}
                    </p>
                    <p className="font-mono text-xs text-lp-muted">
                      {b.skill_live ? `skill ${b.skill_version} live` : 'skill not published'}
                    </p>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
