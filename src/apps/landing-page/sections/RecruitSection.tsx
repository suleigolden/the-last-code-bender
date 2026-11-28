import { Link } from 'react-router-dom';
import { ArrowRight, GitBranch, Layers, Sparkles } from 'lucide-react';
import { Reveal } from '../components/Reveal';
import { SectionHeading } from '../components/SectionHeading';
import { DISCIPLINES } from '../universe/tech';

const POINTS = [
  { icon: Layers, title: 'Search by discipline', body: 'Filter Frontend, Backend, Security, AI, DevOps and more, then narrow by rank and stack.' },
  { icon: GitBranch, title: 'Real GitHub signal', body: 'Every profile is tied to a verified GitHub account with languages and activity you can inspect.' },
  { icon: Sparkles, title: 'Try their skill', body: 'Load a candidate\'s published coding skill in Claude Code and see how they build before you reach out.' },
];

export function RecruitSection() {
  return (
    <section className="border-t border-white/5 px-5 py-20 sm:px-8 sm:py-28">
      <div className="mx-auto grid max-w-7xl gap-12 lg:grid-cols-2 lg:items-center">
        <Reveal>
          <SectionHeading
            eyebrow="recruit"
            title="Hire developers by how they actually code"
            description="Companies discover developers through their discipline, their GitHub profile and the coding skill they publish, not a résumé."
          />
          <Link
            to="/recruit"
            className="group mt-8 inline-flex items-center gap-2 rounded-md border border-white/10 bg-lp-panel px-5 py-2.5 text-sm font-medium text-lp-text transition hover:border-lp-cyan/40"
          >
            Open Recruit
            <ArrowRight className="h-4 w-4 text-lp-cyan transition-transform group-hover:translate-x-1" />
          </Link>
        </Reveal>

        <div className="space-y-4">
          <Reveal delay={80}>
            <div className="flex flex-wrap gap-2">
              {DISCIPLINES.map((d) => (
                <span key={d} className="rounded-full border border-white/10 px-3 py-1 font-mono text-xs text-lp-muted">
                  {d}
                </span>
              ))}
            </div>
          </Reveal>
          {POINTS.map(({ icon: Icon, title, body }, i) => (
            <Reveal key={title} delay={160 + i * 90}>
              <div className="flex gap-4 rounded-lg border border-white/[0.07] bg-lp-panel p-4">
                <Icon className="mt-0.5 h-5 w-5 shrink-0 text-lp-cyan" />
                <div>
                  <h3 className="font-mono text-sm font-semibold text-lp-text">{title}</h3>
                  <p className="mt-1 text-sm leading-relaxed text-lp-muted">{body}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}
